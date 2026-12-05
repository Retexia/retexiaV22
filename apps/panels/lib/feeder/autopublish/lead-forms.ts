/**
 * Facebook Instant Forms: making a copy of one under a new name (Autopublish → launch →
 * "New form"). Pure: no server code, so scripts/test-autopublish.mjs runs it.
 */

/** What a form copy keeps, read from the Page's form list (Meta has no "duplicate" call). */
export const FORM_FIELDS_FULL =
  "id,name,status,locale,questions,privacy_policy_url,legal_content{privacy_policy{url,link_text}},follow_up_action_url,question_page_custom_headline,is_optimized_for_quality," +
  "context_card{title,style,content,button_text},thank_you_page{title,body,button_text,button_type,website_url}";
export const FORM_FIELDS_BASIC = "id,name,status,locale,questions,privacy_policy_url,follow_up_action_url";
/** Read one at a time when a bigger read is refused (a field this form or Page doesn't allow). */
export const FORM_FIELDS_ONE_BY_ONE = ["questions", "privacy_policy_url", "legal_content{privacy_policy{url,link_text}}", "locale", "follow_up_action_url"];

/** The form's privacy link: Meta keeps it in privacy_policy_url or, on newer forms, in legal_content. */
export function formPrivacy(src: Src | null | undefined): string {
  if (!src) return "";
  const legal = src.legal_content && typeof src.legal_content === "object" ? src.legal_content.privacy_policy : null;
  return String(src.privacy_policy_url || (legal && legal.url) || "").trim();
}

/** Standard questions Meta fills in itself: only the type (and key) is sent. */
const PREFILL = /^(FULL_NAME|FIRST_NAME|LAST_NAME|EMAIL|PHONE|STREET_ADDRESS|CITY|STATE|PROVINCE|COUNTRY|POST_CODE|ZIP|DOB|GENDER|MARITIAL_STATUS|RELATIONSHIP_STATUS|MILITARY_STATUS|JOB_TITLE|WORK_PHONE_NUMBER|WORK_EMAIL|COMPANY_NAME)$/;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Src = Record<string, any>;

/**
 * The params to make a copy of a form under a new name: the same questions, intro, thank-you
 * screen, language and privacy link. Questions that depend on other answers (conditional) become
 * plain questions. Pure (tested in scripts/test-autopublish.mjs).
 */
export function copyFormParams(src: Src, name: string, fallbackPrivacy: string | null, full = true, fallbackQuestions: Src[] = []): Record<string, unknown> | null {
  const privacy = formPrivacy(src) || String(fallbackPrivacy || "").trim();
  if (!privacy) return null;
  const questions = (Array.isArray(src.questions) ? src.questions : [])
    .filter((q: Src) => q && typeof q.type === "string")
    .map((q: Src) => {
      const out: Src = { type: q.type };
      if (q.key) out.key = String(q.key);
      if (!PREFILL.test(q.type) && q.label) out.label = String(q.label);
      if (Array.isArray(q.options) && q.options.length) out.options = q.options.filter((o: Src) => o && o.value != null).map((o: Src, i: number) => ({ key: String(o.key ?? `o${i + 1}`), value: String(o.value) }));
      if (q.inline_context) out.inline_context = String(q.inline_context);
      return out;
    });
  // Meta didn't show the questions (permissions): the standard ones (name, phone, address…) instead.
  if (!questions.length) questions.push(...fallbackQuestions);
  if (!questions.length) return null;
  const params: Src = {
    name,
    locale: String(src.locale || "EN_US").toUpperCase(),
    questions,
    privacy_policy: { url: privacy, link_text: "Privacy policy" },
    follow_up_action_url: String(src.follow_up_action_url || privacy),
  };
  if (!full) return params;
  if (src.question_page_custom_headline) params.question_page_custom_headline = String(src.question_page_custom_headline);
  if (src.is_optimized_for_quality === true) params.is_optimized_for_quality = true;
  const cc = src.context_card;
  if (cc && typeof cc === "object" && (cc.title || (Array.isArray(cc.content) && cc.content.length))) {
    params.context_card = Object.fromEntries(Object.entries({ title: cc.title, style: cc.style, content: Array.isArray(cc.content) ? cc.content : undefined, button_text: cc.button_text }).filter(([, v]) => v != null && v !== ""));
  }
  const ty = src.thank_you_page;
  if (ty && typeof ty === "object" && ty.title) {
    const keep = Object.fromEntries(Object.entries({ title: ty.title, body: ty.body, button_text: ty.button_text, button_type: ty.button_type, website_url: ty.website_url }).filter(([, v]) => v != null && v !== ""));
    // A "visit website" button needs its link.
    if (keep.button_type === "VIEW_WEBSITE" && !keep.website_url) delete keep.button_type;
    params.thank_you_page = keep;
  }
  return params;
}
