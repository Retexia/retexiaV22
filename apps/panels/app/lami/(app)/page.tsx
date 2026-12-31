import { Badge, Button, Card, cn } from "@retexia/ui";
import { ArrowRight, Check, CircleAlert, FlaskConical, Play, ShoppingBag, Sparkles, WandSparkles } from "lucide-react";
import Link from "next/link";
import { Face } from "@/components/lami/face";
import { PairCards } from "@/components/lami/pairs";
import { AskBox } from "@/components/lami/panel/ask-box";
import { Autopilot } from "@/components/lami/panel/autopilot";
import { ChannelMark, Face2, Heat, KeepFresh, Pic } from "@/components/lami/panel/bits";
import { pairsFor } from "@/lib/lami/business";
import type { Job } from "@/lib/lami/db";
import { todayInSriLanka } from "@/lib/lami/day";
import { pageLang, pageT } from "@/lib/lami/lang";
import { brainOf, numbers, waiting as getWaiting, type Chat, type Comment, type Order } from "@/lib/lami/manager";
import { special } from "@/lib/lami/occasions";
import { isRunning } from "@/lib/lami/options";
import { addDays, slots } from "@/lib/lami/plan";
import { posts as getPosts, products as getProducts, profileOf, requireShop, sweep } from "@/lib/lami/session";
import { eventText, FORMAT, shortDay, weekday, when } from "@/lib/lami/words";

type Person = { name: string; phone: string };

export default async function Home() {
  const { shop, mine } = await requireShop("/");
  await sweep(shop.id);
  const today = todayInSriLanka();
  const [t, lang, brain, n, w, posts, products, plan, chats, comments, orders, events, jobs, faqs, channels, tried, profile] = await Promise.all([
    pageT(), pageLang(), brainOf(shop.id), numbers(shop.id, 30), getWaiting(shop.id), getPosts(mine, 40), getProducts(mine), slots(shop.id, today, addDays(today, 2)),
    mine.from("lami_chats").select("id, channel, why, last_text, last_at, heat, status, draft, unread, lami_people(name, phone)").eq("practice", false).neq("status", "done").or("status.eq.needs_you,unread.gt.0,draft.not.is.null").order("last_at", { ascending: false }).limit(4),
    mine.from("lami_comments").select("id, channel, author, text, reply, action, at").eq("practice", false).in("action", ["suggested", "needs_you"]).order("at", { ascending: false }).limit(3),
    mine.from("lami_orders").select("id, number, product_name, qty, name").eq("practice", false).eq("status", "new").order("created_at", { ascending: false }).limit(3),
    mine.from("lami_events").select("id, what, details, at").order("id", { ascending: false }).limit(7),
    mine.from("lami_jobs").select("id, post_id, kind, step, problem, created_at").order("created_at", { ascending: false }).limit(60),
    mine.from("lami_faqs").select("id", { count: "exact", head: true }).eq("active", true),
    mine.from("lami_channels").select("id, kind, status"),
    mine.from("lami_chats").select("id", { count: "exact", head: true }).eq("practice", true),
    profileOf(mine),
  ]);
  const newest = new Map<string, Job>();
  for (const j of (jobs.data as Job[] | null) ?? []) if (!newest.has(j.post_id)) newest.set(j.post_id, j);
  const working = posts.filter((p) => isRunning(newest.get(p.id)?.step));
  const ready = posts.filter((p) => p.status === "ready" && p.picture_path && !working.includes(p));
  const needs = w.inbox + w.comments + w.orders + ready.length;
  const connected = (channels.data?.length ?? 0) > 0;
  const next = special(today, addDays(today, 45))[0];
  const waitingChats = (chats.data as unknown as (Chat & { lami_people: Person })[] | null) ?? [];
  const waitingComments = (comments.data as Comment[] | null) ?? [];
  const newOrders = (orders.data as Order[] | null) ?? [];
  const log = (events.data as { id: number; what: string; details: Record<string, unknown>; at: string }[] | null) ?? [];

  // The detailed designs are Sinhala for now, so a shop that posts in English gets the plain button.
  const pairs = shop.post_language === "Sinhala" ? pairsFor(products, posts, profile, 4) : [], fresh = posts.length === 0;
  const make = pairs.length ? <PairCards pairs={pairs} first={fresh} /> : fresh ? (
    <Card as="section" className="flex flex-wrap items-center gap-4 !p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><WandSparkles aria-hidden size={20} /></span><p className="min-w-0 flex-1 basis-52 type-body text-ink">{t("Your first post takes one tap and a few minutes.", "පළවෙනි පෝස්ට් එකට ඕන එක ඔබන එකයි, විනාඩි කිහිපයකුයි.")}</p><Button href="/new">{t("Make my first post", "පළවෙනි පෝස්ට් එක හදන්න")}</Button></Card>
  ) : null;

  const steps = [
    { done: Boolean(profile?.goal && profile.designs.length), href: "/welcome?step=2", text: t("Tell Lami about your business and pick designs", "ඔයාගේ ව්‍යාපාරය ගැන කියලා ඩිසයින් තෝරන්න") },
    { done: products.length > 0, href: "/products", text: t("Add your products", "බඩු එකතු කරන්න") },
    { done: Boolean(shop.logo_path), href: "/settings", text: t("Add your logo", "ලෝගෝ එක දාන්න") },
    { done: Boolean(brain.delivery && brain.payment), href: "/brain", text: t("Tell Lami about delivery and payment", "ඩිලිවරි සහ ගෙවීම් ගැන ලාමිට කියන්න") },
    { done: (faqs.count ?? 0) >= 3, href: "/brain#teach", text: t("Teach Lami 3 answers", "ලාමිට උත්තර 3ක් කියලා දෙන්න") },
    { done: (tried.count ?? 0) > 0, href: "/try", text: t("Talk to Lami as a customer", "කස්ටමර් කෙනෙක් වගේ ලාමිට කතා කරන්න") },
    { done: connected, href: "/connect", text: t("Connect Facebook, Instagram and WhatsApp", "Facebook, Instagram, WhatsApp සම්බන්ධ කරන්න") },
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const status = needs === 0
    ? t("Nothing needs you right now. I'm on it.", "දැන් ඔයාට කරන්න දෙයක් නෑ. මම බලාගන්නම්.")
    : needs === 1 ? t("1 thing needs your yes. The rest is on me.", "ඔයාගේ අවසරය ඕන එක දෙයයි. ඉතුරු ටික මම කරනවා.")
      : t(`${needs} things need your yes. The rest is on me.`, `ඔයාගේ අවසරය ඕන දේවල් ${needs}යි. ඉතුරු ටික මම කරනවා.`);

  return (
    <div className="grid gap-6">
      {working.length ? <KeepFresh seconds={12} /> : null}
      <section className="l-hero grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-5">
          <div className="flex items-start gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white sm:size-20"><Face size={48} mood={working.length ? "draw" : needs ? "hi" : "happy"} /></span>
            <div className="min-w-0">
              <h1 className="text-[26px] leading-tight sm:text-[34px]">{t(`Hi ${shop.name}!`, `හායි ${shop.name}!`)}</h1>
              <p className="mt-1.5 max-w-[46ch] text-[16px] leading-relaxed sm:text-[18px]">{status}</p>
            </div>
          </div>
          <div className="max-w-[680px]">
            <AskBox quick={[t("Plan my week", "මගේ සතිය සැලසුම් කරන්න"), t("What should I post today?", "අද මොනවද පෝස්ට් කරන්නේ?"), ...(next ? [t(`Make an idea for ${next.en}`, `${next.si} එකට අදහසක් දෙන්න`)] : []), t("How did we do this month?", "මේ මාසේ කොහොමද?")]} />
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-x-6 gap-y-1 border-t border-white/25 pt-4 lg:grid-cols-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          {([[n.by_lami + n.comments_answered, t("answers by Lami", "ලාමි දුන්න උත්තර")], [n.orders, t("orders", "ඕඩර්ස්")], [n.posts + n.videos, t("posts and videos", "පෝස්ට් සහ වීඩියෝ")]] as const).map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end lg:flex-row-reverse lg:items-baseline lg:justify-end lg:gap-2"><dt className="text-[13px] leading-snug text-white/90">{label}</dt><dd className="font-display text-[28px] leading-tight tabular-nums">{value}</dd></div>
          ))}
          <div className="col-span-3 text-[12px] text-white/80 lg:col-span-1">{t("last 30 days", "පහුගිය දවස් 30")}</div>
        </dl>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6">
          {working.length ? (
            <Card as="section" className="grid gap-3 !p-5">
              <h2 className="type-h3 text-ink">{t("Lami is working", "ලාමි වැඩ")}</h2>
              {working.map((p) => {
                const j = newest.get(p.id)!;
                return (
                  <Link key={p.id} href={`/posts/${p.id}`} className="flex items-center gap-3 rounded-md bg-surface-sunk p-3 transition-hover hover:bg-brand-soft focus-visible:focus-ring">
                    <Face size={40} mood={j.step === "drawing" ? "draw" : j.step === "checking" ? "check" : "think"} />
                    <span className="min-w-0 flex-1"><span className="block truncate type-label text-ink">{p.product_name}</span><span className="type-small text-ink-muted">{j.step === "drawing" ? t("Drawing it now…", "දැන් අඳිනවා…") : j.step === "checking" ? t("Checking every word…", "හැම වචනයක්ම බලනවා…") : t("Thinking of ideas…", "අදහස් හිතනවා…")}</span></span>
                    <span className="l-dots" aria-hidden><i /><i /><i /></span>
                  </Link>
                );
              })}
            </Card>
          ) : null}

          {fresh ? make : null}

          <section className="grid gap-3">
            <h2 className="type-h3 text-ink">{t("Needs you", "ඔයා බලන්න ඕන")}</h2>
            {needs === 0 ? (
              <Card className="flex items-center gap-4 !p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-soft text-success"><Check aria-hidden size={22} strokeWidth={2} /></span><p className="type-body text-ink-muted">{t("All clear. New orders, hard questions and finished posts come here.", "ඔක්කොම හරි. අලුත් ඕඩර්ස්, අමාරු ප්‍රශ්න, ඉවර කරපු පෝස්ට් මෙතනට එනවා.")}</p></Card>
            ) : (
              <div className="grid gap-3">
                {newOrders.map((o) => (
                  <Link key={o.id} href="/orders" className="group"><Card className="flex items-center gap-4 !p-4 transition-hover group-hover:border-line-strong">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-soft text-success"><ShoppingBag aria-hidden size={18} strokeWidth={1.75} /></span>
                    <span className="min-w-0 flex-1"><span className="block type-label text-ink">{t(`New order #${o.number}`, `අලුත් ඕඩර් එකක් #${o.number}`)}</span><span className="block truncate type-small text-ink-muted">{o.qty} × {o.product_name}{o.name ? ` · ${o.name}` : ""}</span></span>
                    <ArrowRight aria-hidden size={18} className="text-ink-muted" />
                  </Card></Link>
                ))}
                {waitingChats.map((c) => (
                  <Link key={c.id} href={`/inbox?chat=${c.id}`} className="group"><Card className="flex items-center gap-4 !p-4 transition-hover group-hover:border-line-strong">
                    <Face2 name={c.lami_people?.name || c.lami_people?.phone || "?"} channel={c.channel} />
                    <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 type-label text-ink">{c.lami_people?.name || c.lami_people?.phone || t("Customer", "කස්ටමර්")}{c.status === "needs_you" ? <Badge tone="warning">{t("Needs you", "ඔයා ඕන")}</Badge> : null}<Heat value={c.heat} /></span><span className="block truncate type-small text-ink-muted">{c.draft ? `${t("Lami's answer is ready:", "ලාමිගේ උත්තරේ ලෑස්තියි:")} ${c.draft.text}` : c.last_text}</span></span>
                    <span className="type-small text-ink-muted tabular-nums">{when(c.last_at, lang)}</span>
                  </Card></Link>
                ))}
                {waitingComments.map((c) => (
                  <Link key={c.id} href="/comments" className="group"><Card className="flex items-center gap-4 !p-4 transition-hover group-hover:border-line-strong">
                    <Face2 name={c.author || "?"} channel={c.channel} />
                    <span className="min-w-0 flex-1"><span className="block type-label text-ink">{c.author || t("Someone", "කෙනෙක්")} · {t("comment", "කමෙන්ට්")}</span><span className="block truncate type-small text-ink-muted">{c.text}</span></span>
                    <ArrowRight aria-hidden size={18} className="text-ink-muted" />
                  </Card></Link>
                ))}
                {ready.length ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {ready.slice(0, 6).map((p) => (
                      <Link key={p.id} href={`/posts/${p.id}`} className="group focus-visible:focus-ring"><Card padded={false} className="overflow-hidden transition-hover group-hover:border-line-strong">
                        <span className="relative block"><Pic src={`/media/post/${p.id}?w=800&v=${p.picture_path!.slice(-16, -4)}`} ratio="4 / 5" className="w-full" />{p.video_path ? <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-full bg-white text-[#1d4fbe]"><Play aria-hidden size={16} fill="currentColor" /></span> : null}</span>
                        <span className="grid gap-1 p-3"><span className="line-clamp-1 type-label text-ink">{p.product_name}</span><span className="type-small text-brand">{t("Look and approve", "බලලා අනුමත කරන්න")}</span></span>
                      </Card></Link>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <section className="grid gap-3">
            <div className="flex items-center justify-between gap-3"><h2 className="type-h3 text-ink">{t("Next in your playlist", "ඊළඟට ප්ලේලිස්ට් එකේ")}</h2><Button href="/calendar" variant="ghost" size="sm" iconAfter={<ArrowRight aria-hidden size={14} />}>{t("Playlist", "ප්ලේලිස්ට්")}</Button></div>
            {plan.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {plan.slice(0, 4).map((s) => {
                  const p = posts.find((x) => x.id === s.post_id);
                  return (
                    <Link key={s.id} href={p ? `/posts/${p.id}` : `/calendar#${s.id}`} className="group"><Card className="flex h-full gap-3 !p-3 transition-hover group-hover:border-line-strong">
                      {p?.picture_path || s.product_id ? <Pic src={p?.picture_path ? `/media/post/${p.id}?w=400&v=${p.picture_path.slice(-16, -4)}` : `/media/product/${s.product_id}?w=400`} className="w-16 shrink-0 rounded-sm" ratio="4 / 5" contain={!p?.picture_path} /> : null}
                      <span className="min-w-0"><span className="block type-caption text-brand">{s.day === today ? t("Today", "අද") : weekday(s.day, lang)} · {s.time} · {FORMAT[s.format][lang === "si" ? 1 : 0]}</span><span className="mt-0.5 line-clamp-2 block type-label text-ink">{s.title}</span><span className="mt-1 inline-block"><Badge tone={s.status === "approved" ? "success" : "neutral"}>{s.status === "approved" ? t("Approved", "අනුමතයි") : p?.picture_path ? t("Needs your yes", "අවසරය ඕන") : t("Idea", "අදහස")}</Badge></span></span>
                    </Card></Link>
                  );
                })}
              </div>
            ) : (
              <Card className="flex flex-wrap items-center gap-4 !p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Sparkles aria-hidden size={20} /></span><p className="min-w-0 flex-1 basis-52 type-body text-ink-muted">{t("Your next days are empty. Lami can fill the whole week with ideas in one go.", "ඊළඟ දවස් හිස්. ලාමිට එක පාරින් සතියම පුරවන්න පුළුවන්.")}</p><Button href="/calendar?plan=1" icon={<WandSparkles aria-hidden size={16} />}>{t("Plan my week", "සතිය සැලසුම් කරන්න")}</Button></Card>
            )}
          </section>

          {fresh ? null : make}
        </div>

        <aside className="grid gap-6">
          <Autopilot key={`${brain.replies}${brain.comments}${brain.autopilot}`} replies={brain.replies} comments={brain.comments} autopilot={brain.autopilot} />
          {doneSteps < steps.length ? (
            <Card as="section" className="grid gap-3 !p-5">
              <div className="flex items-baseline justify-between"><h2 className="type-h3 text-ink">{t("Get Lami ready", "ලාමිව ලෑස්ති කරන්න")}</h2><span className="type-small text-ink-muted tabular-nums">{doneSteps}/{steps.length}</span></div>
              <span className="h-1.5 overflow-hidden rounded-full bg-surface-sunk" aria-hidden><span className="block h-full rounded-full bg-brand" style={{ width: `${(doneSteps / steps.length) * 100}%` }} /></span>
              <ul className="grid gap-0.5">
                {steps.map((s) => (
                  <li key={s.href + s.text}><Link href={s.href} className="flex min-h-10 items-center gap-3 rounded-md px-1 type-body transition-hover hover:bg-surface-sunk focus-visible:focus-ring">
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", s.done ? "border-success bg-success text-surface" : "border-line-strong")}>{s.done ? <Check aria-hidden size={12} strokeWidth={3} /> : null}</span>
                    <span className={s.done ? "text-ink-muted" : "text-ink"}>{s.text}{s.done ? <span className="sr-only"> ({t("done", "ඉවරයි")})</span> : null}</span>
                  </Link></li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card as="section" className="grid gap-3 !p-5">
            <h2 className="type-h3 text-ink">{t("Test Lami", "ලාමිව ටෙස්ට් කරන්න")}</h2>
            <p className="type-body text-ink-muted">{t("Write to him like a customer on WhatsApp, Messenger or Instagram. See what he answers before anyone else does.", "WhatsApp, Messenger, Instagram එකෙන් ලියන කස්ටමර් කෙනෙක් වගේ ලියලා බලන්න.")}</p>
            <div className="flex items-center gap-2"><ChannelMark kind="whatsapp" size={26} /><ChannelMark kind="facebook" size={26} /><ChannelMark kind="instagram" size={26} /><Button href="/try" size="sm" variant="secondary" className="ml-auto" icon={<FlaskConical aria-hidden size={14} />}>{t("Start", "පටන් ගන්න")}</Button></div>
          </Card>
          {next ? (
            <Card as="section" className="grid gap-2 !p-5">
              <span className="type-caption text-brand">{shortDay(next.day, lang)}{next.sure ? "" : ` · ${t("estimated date", "ආසන්න දිනය")}`}</span>
              <h2 className="type-h3 text-ink">{lang === "si" ? next.si : next.en}</h2>
              <p className="type-body text-ink-muted">{lang === "si" ? next.tip.si : next.tip.en}</p>
              <Button href="/offers" size="sm" variant="secondary" className="justify-self-start">{t("See special days", "විශේෂ දවස් බලන්න")}</Button>
            </Card>
          ) : null}
          <Card as="section" className="grid gap-3 !p-5">
            <h2 className="type-h3 text-ink">{t("What happened", "වුණ දේවල්")}</h2>
            {log.length ? (
              <ol className="grid gap-1">
                {log.map((e) => {
                  const x = eventText(e, t);
                  return <li key={e.id}><Link href={x.href} className="flex items-start gap-3 rounded-md px-1 py-1.5 type-small transition-hover hover:bg-surface-sunk focus-visible:focus-ring"><span className={cn("mt-0.5 shrink-0", x.tone === "bad" ? "text-danger" : x.tone === "you" ? "text-warning" : x.tone === "good" ? "text-success" : "text-ink-muted")}>{x.tone === "bad" || x.tone === "you" ? <CircleAlert aria-hidden size={16} /> : <Check aria-hidden size={16} />}</span><span className="min-w-0 flex-1 text-ink">{x.text}</span><span className="shrink-0 text-ink-muted tabular-nums">{when(e.at, lang)}</span></Link></li>;
                })}
              </ol>
            ) : <p className="type-small text-ink-muted">{t("Nothing yet. Everything Lami does is written here.", "තාම මුකුත් නෑ. ලාමි කරන හැම දෙයක්ම මෙතන ලියවෙනවා.")}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
