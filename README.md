SafeWalk Iloilo
SafeWalk Iloilo is a community-driven, browser-based pedestrian navigation web app that generates walking routes favoring "better-rated" roads over strictly shortest distances based entirely on crowd-sourced road condition feedback. Using OpenStreetMap data and local device storage with no separate backend, the app locates the user, compares an avoided "lower-rated" direct path (red dashed line) against a recommended path (green solid line) without making safety guarantees or labeling unrated roads as safe, tracks live GPS movement only after the user taps Start, and concludes each walk with a brief three-question survey on lighting, bystanders, and house accessibility that updates the road's local report history.
Demo flow
1.	Choose the demo start point or request a one-time GPS location.
2.	Pick a destination from the configured demo places.
3.	Review the recommended route and, when different, the avoided direct route.
4.	Tap Start Walk to begin continuous GPS tracking.
5.	Tap Arrived, answer the three condition questions, and submit.
6.	Review the confirmation. Submitted answers and local rating changes remain in that browser on that device.
The demo roads and destinations are configured in data/roads.json; hand-entered sample ratings are in data/ratings.json.
Prototype assumptions
The team has not finalized the rating formula, how multiple reports are combined, whether a survey applies to one road or the whole route, final survey wording, or route-cost penalties. The current implementation uses temporary demo rules: it averages the three answers onto a 0–100 score, applies that report to each mapped road segment on the recommended route, combines scores using a running average, and applies route-cost multipliers by rating. These rules are visible in the app as provisional and should not be presented as final team policy.
Sample ratings are illustrative hand-entered data, not real community results. Roads without a rating are shown as Unknown.
Privacy and limitations
·	The app does not continuously track location while idle. Continuous tracking starts only after Start Walk and stops after Arrived.
·	The app does not upload GPS paths. Survey answers, a timestamp, the route's road IDs, and local rating overrides are stored in browser localStorage on the device.
·	Clearing browser site data removes locally saved reports and rating overrides.
·	The route network covers only the small configured demo area. GPS is matched to the nearest mapped node, so the displayed route can differ from the user's exact position; GPS can also be inaccurate.
·	The app has no backend, accounts, report synchronization, emergency response features, or broader road-data coverage.
·	Map tiles and the Leaflet library require internet access.
