#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

@interface Craft : UIViewController <WKNavigationDelegate>
@end

@implementation Craft
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return YES; }
- (void)loadView {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    // Only a copy installed by hand or from TestFlight asks about play data.
    // A store copy has neither a profile nor a sandbox receipt.
    BOOL test = [NSBundle.mainBundle pathForResource:@"embedded" ofType:@"mobileprovision"] ||
        [NSBundle.mainBundle.appStoreReceiptURL.lastPathComponent isEqualToString:@"sandboxReceipt"];
    config.applicationNameForUserAgent = test ? @"CraftPad CraftTest" : @"CraftPad";
    config.allowsInlineMediaPlayback = YES;
    config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    WKWebView *game = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    game.navigationDelegate = self;
    game.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    game.scrollView.bounces = NO;
    self.view = game;
    [self showMenu:game];
}
- (void)showMenu:(WKWebView *)game {
    NSURL *root = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"web" isDirectory:YES];
    [game loadFileURL:[root URLByAppendingPathComponent:@"index.html"] allowingReadAccessToURL:root];
}
- (void)webView:(WKWebView *)game decidePolicyForNavigationAction:(WKNavigationAction *)action
  decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    NSString *root = [NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"web"];
    if (url.isFileURL && [url.path.stringByDeletingLastPathComponent isEqualToString:root] &&
        ([url.lastPathComponent isEqualToString:@"index.html"] || [url.lastPathComponent isEqualToString:@"game.html"])) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    // Revision's own pages sign an iPad in, with a code a signed-in phone approves.
    if ([url.scheme isEqualToString:@"https"] && [url.host isEqualToString:@"app.revision.studio"] && !url.port) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    if ([url.scheme isEqualToString:@"https"] && [url.host isEqualToString:@"craft.revision.site"] && !url.port) {
        if ([url.path isEqualToString:@"/ipad-menu"]) {
            decide(WKNavigationActionPolicyCancel);
            [self showMenu:game];
            return;
        }
        if (action.sourceFrame.request.URL.isFileURL && [url.query isEqualToString:@"browser"]) {
            [UIApplication.sharedApplication openURL:[NSURL URLWithString:@"https://craft.revision.site/app/"] options:@{} completionHandler:nil];
        } else {
            decide(WKNavigationActionPolicyAllow);
            return;
        }
    }
    decide(WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)game didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled || ![error.domain isEqualToString:NSURLErrorDomain]) return;
    [self showMenu:game];
    UIAlertController *alert = [UIAlertController alertControllerWithTitle:@"Could not connect"
        message:@"Check your connection or choose Play Solo." preferredStyle:UIAlertControllerStyleAlert];
    [alert addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault handler:nil]];
    [self presentViewController:alert animated:YES completion:nil];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)game {
    [game reload];
}
@end

@interface SceneDelegate : UIResponder <UIWindowSceneDelegate>
@property (strong,nonatomic) UIWindow *window;
@end
@implementation SceneDelegate
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session
  options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window.rootViewController = [Craft new];
    [self.window makeKeyAndVisible];
}
@end

@interface Delegate : UIResponder <UIApplicationDelegate>
@end
@implementation Delegate
@end
int main(int argc, char **argv) {
    @autoreleasepool { return UIApplicationMain(argc, argv, nil, NSStringFromClass(Delegate.class)); }
}
