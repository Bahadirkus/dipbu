import UIKit
import Capacitor
import UserNotifications

// Uygulama kapalıyken bildirime dokunulunca iOS, dokunuşu yalnızca açılış bitmeden atanmış alıcıya verir; Capacitor kendi alıcısını
// ekran kurulurken (daha geç) atar ve dokunuş kaybolur. Bu alıcı dokunuşu tutar, Capacitor'ınki gelince ona verir.
final class ErkenBildirim: NSObject, UNUserNotificationCenterDelegate {
    static let ortak = ErkenBildirim()

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        ilet(response, 0)
        completionHandler()
    }

    private func ilet(_ response: UNNotificationResponse, _ deneme: Int) {
        let center = UNUserNotificationCenter.current()
        if let alici = center.delegate, alici !== self {
            alici.userNotificationCenter?(center, didReceive: response, withCompletionHandler: {})
        } else if deneme < 200 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.ilet(response, deneme + 1) }
        }
    }
}

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = ErkenBildirim.ortak
        return true
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    // Bildirim: Apple'ın verdiği cihaz belirtecini eklentilere iletir (bildirim eklentisi kurulu değilse hiçbir etkisi olmaz)
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}
