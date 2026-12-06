import common from "./common";
import nav from "./nav";
import settings from "./settings";
import home from "./home";
import kitchen from "./kitchen";
import house from "./house";
import tour from "./tour";
import recipes from "./recipes";
import ai from "./ai";
import shopping from "./shopping";
import favourites from "./favourites";
import routine from "./routine";
import members from "./members";
import houseSettings from "./houseSettings";
import errors from "./errors";
import publicPages from "./public";
import landing from "./landing";
import auth from "./auth";
import feedback from "./feedback";
import history from "./history";

/** Every piece of text in the app, English and Bahasa Melayu side by side:
 * "key": ["English", "Bahasa Melayu"]. Split by area; merged here. */
export const messages = {
  ...common,
  ...nav,
  ...settings,
  ...home,
  ...kitchen,
  ...house,
  ...tour,
  ...recipes,
  ...ai,
  ...shopping,
  ...favourites,
  ...routine,
  ...members,
  ...houseSettings,
  ...errors,
  ...publicPages,
  ...landing,
  ...auth,
  ...feedback,
  ...history,
};

export type MessageKey = keyof typeof messages;
export type Messages = Record<string, readonly [string, string]>;
