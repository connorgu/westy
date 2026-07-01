//
//  AggregatorCheckoutViewController.swift
//  Westy — NATIVE REFERENCE (not used by the web app)
//
//  This is the iOS reference implementation of the "in-app browser checkout"
//  strategy that the web app (src/screens/Checkout.tsx) simulates. On a real
//  device this WKWebView loads the platform's own mobile site, the user logs in
//  directly with that platform (Westy never sees the password), the session
//  cookie persists in WKWebsiteDataStore, injected JS adds the chosen items to
//  the web cart, and the user presses the platform's own "Place order" button.
//
//  ⚠️ LEGAL / ToS NOTE — validate before shipping:
//  Automating interactions and persisting a platform's authenticated session
//  very likely conflicts with DoorDash / Uber Eats / Grubhub / Postmates Terms
//  of Service (most prohibit automated access). Holding a live logged-in session
//  is a real security responsibility even though no password is stored. Have
//  counsel review the ToS posture and consider official deep-link / affiliate
//  programs as the compliant alternative.
//
//  The selectors below are illustrative — real sites change DOM frequently and
//  use anti-automation measures, so production would need resilient selectors,
//  retries, and graceful fallback to a plain hand-off.
//

import UIKit
import WebKit

final class AggregatorCheckoutViewController: UIViewController, WKNavigationDelegate {

    private var webView: WKWebView!

    /// Cart payload passed from the React Native / native frontend.
    var targetFoodItems: [[String: Any]] = [
        ["itemName": "Classic Chicken Bowl", "modifier": "Extra Guacamole"]
    ]

    override func viewDidLoad() {
        super.viewDidLoad()
        setupWebView()
    }

    private func setupWebView() {
        let configuration = WKWebViewConfiguration()

        // Persistent store keeps the platform session cookie on-device so the
        // user stays logged in across launches (the "log in once" behaviour).
        configuration.websiteDataStore = WKWebsiteDataStore.default()
        configuration.allowsInlineMediaPlayback = true

        webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        view.addSubview(webView)

        if let targetUrl = URL(string: "https://www.ubereats.com") {
            webView.load(URLRequest(url: targetUrl))
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Only inject once the user has reached a storefront (i.e. past login).
        if let url = webView.url?.absoluteString, url.contains("ubereats.com/store") {
            executeCartAutomation()
        }
    }

    private func executeCartAutomation() {
        guard
            let jsonData = try? JSONSerialization.data(withJSONObject: targetFoodItems),
            let jsonString = String(data: jsonData, encoding: .utf8)
        else { return }

        let injectionScript = """
        (function() {
            const checkoutPayload = \(jsonString);

            function processItemInjection(itemIndex) {
                if (itemIndex >= checkoutPayload.length) {
                    window.location.href = "https://www.ubereats.com/checkout";
                    return;
                }
                const currentTarget = checkoutPayload[itemIndex];
                const foodCard = Array.from(document.querySelectorAll('h3, div, button'))
                    .find(el => el.textContent.toLowerCase().includes(currentTarget.itemName.toLowerCase()));

                if (foodCard) {
                    foodCard.click();
                    setTimeout(() => {
                        const modifierOption = Array.from(document.querySelectorAll('label, span'))
                            .find(el => el.textContent.toLowerCase().includes(currentTarget.modifier.toLowerCase()));
                        if (modifierOption) { modifierOption.click(); }

                        const submitBtn = document.querySelector('button[type="submit"]')
                            || document.querySelector('button[class*="add-to-cart"]');
                        if (submitBtn) {
                            submitBtn.click();
                            setTimeout(() => processItemInjection(itemIndex + 1), 1000);
                        }
                    }, 750);
                }
            }
            processItemInjection(0);
        })();
        """

        webView.evaluateJavaScript(injectionScript) { _, error in
            if let error = error {
                // In production: fall back to a plain hand-off rather than failing silently.
                print("Automation exception: \(error.localizedDescription)")
            }
        }
    }
}
