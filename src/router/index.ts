import { createRouter, createWebHashHistory } from "vue-router";
import HomePage from "@/components/HomePage.vue";
import StoryJourney from "@/components/StoryJourney.vue";
import CreationPage from "@/components/CreationPage.vue";
import CreationRecordsPage from "@/components/CreationRecordsPage.vue";
import AboutPage from "@/components/AboutPage.vue";
import ClassroomResearchPage from "@/components/ClassroomResearchPage.vue";

// v1.1 unregisters 开始对话 (#/chat) and 陪伴角色 (#/roles). The page
// components stay on disk. Those hashes are not named routes; the catch-all
// below redirects them, and any other unknown path, to home.
export const pageKeys = ["home", "story", "classroom", "create", "records", "about"] as const;
export type PageKey = (typeof pageKeys)[number];

export function isPageKey(value: string): value is PageKey {
  return (pageKeys as readonly string[]).includes(value);
}

/**
 * Hash history, not HTML5 history. The Nest static host serves `dist` with
 * fallthrough and no SPA rewrite (server/application.ts), and the repo has no
 * host rewrite config. `#/story` still resolves to index.html on plain static
 * hosting, so refresh and pasted links keep working.
 * The pre-router classroom link was `#classroom` (no slash). Rewrite it once
 * so existing bookmarks open the same page.
 */
function adoptLegacyClassroomHash() {
  if (typeof window === "undefined" || window.location.hash !== "#classroom") return;
  const next = `${window.location.pathname}${window.location.search}#/classroom`;
  window.history.replaceState(window.history.state, "", next);
}

adoptLegacyClassroomHash();

declare module "vue-router" {
  interface RouteMeta {
    keepAlive?: boolean;
  }
}

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "home", component: HomePage },
    { path: "/story", name: "story", component: StoryJourney, meta: { keepAlive: true } },
    { path: "/classroom", name: "classroom", component: ClassroomResearchPage, meta: { keepAlive: true } },
    { path: "/create", name: "create", component: CreationPage },
    { path: "/records", name: "records", component: CreationRecordsPage },
    { path: "/about", name: "about", component: AboutPage },
    { path: "/:pathMatch(.*)*", redirect: { name: "home" } },
  ],
});
