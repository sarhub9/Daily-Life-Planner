import { Redirect } from 'expo-router';

/** Landing route for the OAuth deep link (dailylifeplanner://sso-callback). Clerk finishes the session; we just go home. */
export default function SsoCallback() {
  return <Redirect href="/" />;
}
