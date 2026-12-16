import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/tasks(.*)",
  "/calendar(.*)",
  "/habits(.*)",
  "/goals(.*)",
  "/notes(.*)",
  "/analytics(.*)",
  "/notifications(.*)",
  "/reminders(.*)",
  "/settings(.*)",
  "/account(.*)",
  "/admin(.*)",
]);

const isPublicAuthRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/login(.*)",
  "/register(.*)",
  "/forgot-password(.*)",
  "/sso-callback(.*)",
]);

export default clerkMiddleware(async (auth, request) => {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const { userId } = await auth();
    const target = userId ? "/dashboard" : "/sign-in";
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (isProtectedRoute(request)) {
    const { userId, sessionClaims, redirectToSignIn } = await auth();
    if (!userId) {
      return redirectToSignIn({ returnBackUrl: request.url });
    }
    if (pathname.startsWith("/admin")) {
      const role = sessionClaims?.publicMetadata as { appRole?: string } | undefined;
      if (role?.appRole !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    }
  }

  if (isPublicAuthRoute(request)) {
    const { userId } = await auth();
    if (userId) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};