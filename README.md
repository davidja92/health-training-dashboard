# Health & Training — quick start

**Personal dashboard:** https://davidja92.github.io/health-training-dashboard/  
**Sample-only dashboard (no sign-in):** https://davidja92.github.io/health-training-dashboard/demo.html

## Access and automatic updates
Open the personal address in Safari or Chrome and sign in with your approved account. New members need their own invitation from the administrator. Data is private by default. The Pages site contains code, not health records. The records are in the protected online database; your PC does not need to stay on. Your phone still needs an internet connection and iOS controls when Health data can be read/exported.

## Doctor
Sign in, select **Sources → Check connection & backups**. Doctor checks the database, registered connections, last successful uploads, newest reading, Garmin key expiry, daily backup schedule, latest job and snapshot. It gives a plain-language action when a check is missing. Apple app background permission and a member's private GitHub schedule cannot be checked remotely: check them in the app and the private worker's Actions tab respectively. Data older than 36 hours is marked stale. In-project recovery snapshots retain up to seven days; they are not independent disaster-recovery backups. The free service has limits and can change.

## Connect or reconnect
- **Apple Health:** Sources → Connect Apple Health. Install Actually Free Health Data on the iPhone. Copy its connection address from the dashboard into the app's **Webhook** destination. Create a private upload key **only if connecting or replacing a lost key**, then tap Copy Apple upload key. Add the header named x-health-upload-token and paste the copied value. Save your time zone in Sources, select Apple as primary if appropriate, enable desired metrics/workouts and Health read permissions, and use Send test then Sync. Enable automatic sync and Background App Refresh. Creating a replacement key invalidates the old one.
- **Garmin:** Each member needs their own official Personal API key and private GitHub sync repository. In Sources, use the Garmin setup instructions and download the member worker. Keep keys in repository Actions secrets only. Run Personal Garmin sync manually in sync mode before enabling SYNC_ENABLED. Set the actual expiry date and time zone. The worker checks every four hours, with a rolling seven-day refresh and resumable history. Run its workflow in doctor mode to check the upload connection. Renew when the dashboard warns 14 days before expiration. Never share a Garmin key, dashboard upload key, or password.

## Move to another computer or phone
On a new computer, open the same website and sign in. No database import is required. On a new iPhone, install the export app and repeat Apple setup if needed. Garmin's private worker stays in GitHub. Keep access to your original account; reauthorize any source as required.

## Stop or delete
For your own account: revoke the appropriate upload keys in Sources; remove the Apple export destination, disable background export and revoke Health access if desired. For Garmin, disable the private repo workflow, remove SYNC_ENABLED and delete its private secrets; revoke the Garmin key on Garmin Connect. Ask the administrator to remove your account and associated records, including any recovery snapshots containing your data. The administrator must handle backup retention/purging privately. Do not delete the shared project if friends still use it.
For a complete shutdown by the administrator only: first notify every member, turn off sync workers, cancel the Supabase cron job named health-dashboard-daily-backup, revoke member connections, then remove the Supabase project and GitHub Pages repository (permanent). Backups inside the project are also removed with project deletion. No personal data or secret belongs in GitHub.

General fitness only, not medical advice. Missing data is shown as a gap; sample mode is fictional. Group sharing is private, opt-in and limited to approved members.

## Friends and privacy controls
Open **Group**. An invited account can request membership with an alias; you (the administrator) approve the request in **Group → Manage**. Invite new login accounts in Supabase Authentication first. No new account or member is silently approved. Group **Privacy** starts with every metric off. Choose individual daily values to share with approved members; routes, raw records, passwords, keys, exact times and supplement names are never shared. New consent begins today, not earlier days; switching off a choice hides it on subsequent group refreshes. Previously viewed information cannot be recalled. Weekly step/workout-day rankings require a separate opt-in. Create private personal challenges or, as administrator, group challenges; joining group challenges is voluntary and requires consent for the matching metric. Removing group access never deletes personal health records.
