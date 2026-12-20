#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

@interface Craft : UIViewController <WKNavigationDelegate>
@end

@implementation Craft
- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return YES; }
- (void)loadView {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.allowsInlineMediaPlayback = YES;
    config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    WKWebView *game = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    game.navigationDelegate = self;
    game.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    game.scrollView.bounces = NO;
    self.view = game;
    NSURL *root = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"web" isDirectory:YES];
    [game loadFileURL:[root URLByAppendingPathComponent:@"index.html"] allowingReadAccessToURL:root];
}
- (void)webView:(WKWebView *)game decidePolicyForNavigationAction:(WKNavigationAction *)action
  decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    if (url.isFileURL) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    if ([url.absoluteString isEqualToString:@"https://craft.revision.site/app/"]) {
        [UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];
    }
    decide(WKNavigationActionPolicyCancel);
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
