import { createRouter, createWebHashHistory } from "vue-router";
import HomePage from "@/components/HomePage.vue";
import StoryJourney from "@/components/StoryJourney.vue";
import StartChatPage from "@/components/StartChatPage.vue";
import CreationPage from "@/components/CreationPage.vue";
import CreationRecordsPage from "@/components/CreationRecordsPage.vue";
import AboutPage from "@/components/AboutPage.vue";
import RoleManagementPage from "@/components/RoleManagementPage.vue";
import ClassroomResearchPage from "@/components/ClassroomResearchPage.vue";

export const pageKeys = ["home", "story", "classroom", "chat", "roles", "create", "records", "about"] as const;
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
    { path: "/chat", name: "chat", component: StartChatPage },
    { path: "/roles", name: "roles", component: RoleManagementPage },
    { path: "/create", name: "create", component: CreationPage },
    { path: "/records", name: "records", component: CreationRecordsPage },
    { path: "/about", name: "about", component: AboutPage },
    { path: "/:pathMatch(.*)*", redirect: { name: "home" } },
  ],
});
