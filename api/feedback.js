import { db, origin } from "../cloud/config.mjs";
import { feedbackHandler } from "../cloud/feedback.mjs";
export default feedbackHandler(db, origin, process.env.BETTER_AUTH_SECRET);
