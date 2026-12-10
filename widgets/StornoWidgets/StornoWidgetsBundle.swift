import WidgetKit
import SwiftUI

@main
struct StornoWidgetsBundle: WidgetBundle {
    var body: some Widget {
        TodaySalesWidget()
        UnpaidWidget()
    }
}
