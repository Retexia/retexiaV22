# Changes to the live database for the new website

Nothing here has been run yet. It is the exact difference between the live content (copied on
13 December 2026) and the content after the two new SQL files, worked out on a copy on this computer.

**Order:** 1. back up the database. 2. Run `0062`. 3. Deploy the new website and admin. 4. Run `0063`.

## 0062: cancelling keeps access until the end of the paid period

File: `supabase/migrations/0062_cancel_at_period_end.sql`. It changes no existing order, payment or customer.

- Adds one empty column, `orders.cancel_at` (the date a cancelled plan stops), and an index for it.
- Changes two functions, so cancelling sets that date and no longer closes the order at once:
  `customer_cancelled_subscription` and `svc_gateway_subscription`.
- Adds three functions: `_order_paid_until`, `_order_cancel` and `run_cancellations`.
- Adds one hourly job, `retexia-cancellations`, which closes orders whose `cancel_at` date has passed.

## 0063: website texts

File: `supabase/migrations/0063_website_content.sql`. It changes 97 rows, adds 12 and removes 39
(the removed ones are labels that the new website no longer uses). Prices, orders, payments and
customers are not touched. The tables below list every change. The three policies are long, so their
full text is in section 11 of the SQL file.

### site_settings (3)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| settings | address | No.238/7 battamulla, Colombo, Sri Lanka | No. 238/7, Rendapola Road, Thalangama North, Battaramulla |
| settings | business_hours | Monday to Saturday, 9.00 am to 6.00 pm | Monday to Saturday, 9:00 am to 6:00 pm |
| settings | copyright_text | © {year} Retexia. All rights reserved. | © {year} {company}. Company No. {company_number}. |

### pages (15)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| /products | seo_description | Ready-made tools for small businesses, set up by the Retexia team. | Compare Retexia's tools: Lingo for WhatsApp, Post for social media, Feeder and MetaFlow for online sellers, and Plan, which is free. Prices in LKR. |
| /contact | seo_title | *(empty)* | Contact Retexia |
| /contact | seo_description | Talk to the Retexia team about a product, a custom project or a quote. We reply within one working day. | Talk to the Retexia team by WhatsApp, phone, email or the contact form. Our office is in Battaramulla, Sri Lanka. We reply within one working day. |
| /terms | title | Terms of service | Terms of Service |
| /terms | seo_description | The terms for using the Retexia website and services. | The terms for using retexia.com and Retexia Lingo, Post, Feeder, MetaFlow and Plan: billing, renewals, cancelling, refunds and fair use. |
| /privacy | title | Privacy policy | Privacy Policy |
| /privacy | seo_description | How Retexia collects, uses and protects your information. | What information Retexia collects, why, who we share it with, how long we keep it, and how to see, correct or delete yours. |
| /refund-policy | title | Refund policy | Refund & Cancellation Policy |
| /refund-policy | seo_description | How refunds work for Retexia plans paid through Paddle. | How to cancel a Retexia plan, when it stops, who can get a refund, and how long refunds take. |
| /post | seo_description | Post prepares posts in your brand for Facebook and Instagram every day and publishes them on time. Plans from LKR 5,900 a month. | Post prepares posts in your brand for Facebook and Instagram every day and publishes them on time. Plans from LKR 8,900 a month. |
| /feeder | seo_title | Retexia Feeder · Medical Essentials. Better Access. Better Value. | Retexia Feeder · Ads, comments and orders for Feeder resellers |
| /feeder | seo_description | Medical Essentials. Better Access. Better Value. | For Feeder resellers: launch ads in one click, answer every comment, take WhatsApp orders and get one courier file. Plans from LKR 1,900 a month, free for 14 days. |
| /metaflow | seo_description | Ads in one click, every comment answered, WhatsApp orders day and night, budget moved to what sells, and one courier file in your format. Free for 14 days. | For any online seller in Sri Lanka, with your own products: ads in one click, every comment answered, WhatsApp orders and one courier file in your format. Free for 14 days. |
| /web-development | is_published | true | false |
| /web-development | show_in_sitemap | true | false |

### page_sections (103)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| /terms · rich_text | title | Terms of service | Terms of Service |
| /terms · rich_text | body | *(2416 characters)* | Full new text: see section 11 of the SQL file |
| /terms · rich_text | subtitle | Last updated: 2 October 2026 | Last updated: 13 December 2026 |
| /home · about | stats.1.label | Languages, plus Singlish | Languages: English, Sinhala, Tamil and Singlish |
| /home · about | stats.1.value | 3 | 4 |
| /home · about | stats.2.label | Average setup time | Working days to set up Lingo |
| /home · about | stats.2.value | 1 day | 1–3 |
| /home · cta | primary_cta.label | See plans and prices | See Lingo plans |
| /home · cta | subtitle | Tell us about your business and we will have your WhatsApp answering customers within days. | Tell us about your business. Lingo can be answering your WhatsApp customers in 1–3 working days. |
| /products · hero | subtitle | Ready-made, set up by our team, and priced for small businesses. | Ready-made tools, priced for small businesses in Sri Lanka. |
| /home · hero | chat.messages.0.text | Hi, me floral dress eka M size thiyenawada? | Dress eka M size thiyenawada? |
| /home · hero | chat.messages.0.time | 9:41 pm | *(empty)* |
| /home · hero | chat.messages.1.text | Ow, thiyenawa. Floral midi dress, size M, Rs. 4,850. Colombo delivery Rs. 350, next day. | Ow, M thiyenawa. Floral midi dress eka LKR 4,850. Colombo delivery LKR 350. |
| /home · hero | chat.messages.1.time | 9:41 pm | *(empty)* |
| /home · hero | chat.messages.2.text | Kohomada order karanne? | Hari, ekak ganna ona |
| /home · hero | chat.messages.2.time | 9:42 pm | *(empty)* |
| /home · hero | chat.messages.3.from | business | order |
| /home · hero | chat.messages.3.text | Your name, address and phone number ewanna. Cash on delivery okay. | Order confirmed<br>1 × Floral midi dress, M<br>LKR 5,200 with delivery |
| /home · hero | chat.messages.3.time | 9:42 pm | *(empty)* |
| /home · hero | chat.messages.4.from | customer | *(empty)* |
| /home · hero | chat.messages.4.text | ස්තූතියි | *(empty)* |
| /home · hero | chat.messages.4.time | 9:43 pm | *(empty)* |
| /home · hero | chat.messages.5.from | business | *(empty)* |
| /home · hero | chat.messages.5.text | ඔබට ස්තූතියි. We will confirm your order in the morning. | *(empty)* |
| /home · hero | chat.messages.5.time | 9:43 pm | *(empty)* |
| /home · hero | primary_cta.href | /lingo | /products |
| /home · hero | primary_cta.label | See Retexia Lingo | See products |
| /home · hero | subtitle | Retexia builds simple tools that take care of the busywork. Start with Retexia Lingo: your WhatsApp replies to customers in seconds, day and night. | Retexia makes simple tools that reply to your customers, post for you and run your ads, so you can get on with your work. |
| /home · products | subtitle | Pick a tool, tell us about your business, and we switch it on. More tools are on the way. | Pick a tool, tell us about your business, and switch it on. |
| /home · steps | items.1.text | We build it, test it with real questions and show you before it goes live. | We build it, test it with real questions and show you before it goes live. Lingo takes 1–3 working days. |
| /lingo · cta | primary_cta.label | Choose a plan | See Lingo plans |
| /lingo · cta | subtitle | Pick a plan today. We will be in touch within one working day. | Pick a plan today. Lingo is usually ready 1–3 working days after your payment is confirmed. |
| /plan · cta | primary_cta.href | https://plan.retexia.com | /signup?next=https%3A%2F%2Fplan.retexia.com |
| /plan · cta | primary_cta.label | Start free | Create a free account |
| /plan · cta | subtitle | Sign in with your Retexia account and set your first goal in a minute. | Create a Retexia account with your name and email, confirm your email, and set your first goal. No card needed. |
| /feeder · hero | title | Medical Essentials. Better Access. Better Value. | Sell Feeder products without the busywork |
| /feeder · hero | visual | none | lingo_chat |
| /feeder · hero | primary_cta.label | See plans | See Feeder plans |
| /feeder · hero | subtitle | Feeder is a modern reselling platform that connects customers with quality medical products and everyday essentials through a simple, reliable shopping experience. | For Feeder resellers: launch your ads in one click, answer every comment, take WhatsApp orders day and night, and turn every lead into one courier file. |
| /feeder · hero | chat.name | *(empty)* | Feeder reseller |
| /feeder · hero | chat.status | *(empty)* | Replies instantly |
| /feeder · hero | chat.messages.0.from | *(empty)* | customer |
| /feeder · hero | chat.messages.0.text | *(empty)* | මේක තාම තියෙනවද? |
| /feeder · hero | chat.messages.1.from | *(empty)* | business |
| /feeder · hero | chat.messages.1.text | *(empty)* | ඔව්, තියෙනවා. එකක් LKR 3,490යි, delivery LKR 350යි. ඇණවුම් කරන්නද? |
| /feeder · hero | chat.messages.2.from | *(empty)* | customer |
| /feeder · hero | chat.messages.2.text | *(empty)* | ඔව්, එකක් එවන්න |
| /feeder · hero | chat.messages.3.from | *(empty)* | order |
| /feeder · hero | chat.messages.3.text | *(empty)* | Order confirmed<br>1 item, cash on delivery<br>LKR 3,840 with delivery<br>Added to your courier file |
| /feeder · features | title | Everything you need to process orders faster | Every tool a Feeder reseller needs |
| /feeder · features | subtitle | Stop manually copying data between spreadsheets. Bulk Create handles multiple order files in one workflow and produces a clean, consistent output. | They all work with Feeder's product list, so you pick a product instead of typing it in. |
| /privacy · rich_text | title | Privacy policy | Privacy Policy |
| /privacy · rich_text | body | *(2737 characters)* | Full new text: see section 11 of the SQL file |
| /privacy · rich_text | subtitle | Last updated: 2 October 2026 | Last updated: 13 December 2026 |
| /feeder · faq | title | Everything you need to know about using Feeder automations. | Questions about Feeder |
| /feeder · faq | subtitle | Feeder Automations are tools designed to handle repetitive operational tasks such as processing files, organizing order data, converting formats, and preparing information for further use. | *(empty)* |
| /lingo · hero | chat.messages.0.time | 10:12 pm | *(empty)* |
| /lingo · hero | chat.messages.1.text | Chocolate fudge 1kg is Rs. 3,900. Kandy town delivery is free for orders above Rs. 3,000. | Chocolate fudge 1kg is LKR 3,900. Kandy town delivery is free for orders above LKR 3,000. |
| /lingo · hero | chat.messages.1.time | 10:12 pm | *(empty)* |
| /lingo · hero | chat.messages.2.time | 10:13 pm | *(empty)* |
| /lingo · hero | chat.messages.3.time | 10:13 pm | *(empty)* |
| /lingo · hero | chat.messages.4.time | 10:14 pm | *(empty)* |
| /lingo · hero | chat.messages.5.from | business | order |
| /lingo · hero | chat.messages.5.text | Done, Amaya. Chocolate fudge 1kg for Sunday 4 pm. The owner will confirm by morning. | Order saved<br>1 × Chocolate fudge cake, 1kg<br>Amaya, Sunday 4 pm<br>LKR 3,900 |
| /lingo · hero | chat.messages.5.time | 10:14 pm | *(empty)* |
| /lingo · hero | primary_cta.label | See plans | See Lingo plans |
| /post · hero | primary_cta.label | See plans | See Post plans |
| /post · cta | primary_cta.label | Choose a plan | See Post plans |
| /plan · hero | primary_cta.href | https://plan.retexia.com | /signup?next=https%3A%2F%2Fplan.retexia.com |
| /plan · hero | primary_cta.label | Start free | Create a free account |
| /feeder · steps | title | Get started in three simple steps | Start selling in three steps |
| /feeder · steps | items.0.text | Select the workflow you want to run based on the task you need to complete. | Take one tool or all of them. Every plan is free for 14 days and your panel opens straight away. |
| /feeder · steps | items.0.title | Choose an Automation | Choose a plan |
| /feeder · steps | items.1.icon | wrench | cable |
| /feeder · steps | items.1.text | Upload the required files or enter the information needed for the automation. | Your Facebook Page, ad account and WhatsApp number, once. |
| /feeder · steps | items.1.title | Add Your Data | Connect your accounts |
| /feeder · steps | items.2.text | Feeder processes the task and gives you the completed output ready for your next step. | Launch ads, answer comments, take orders and download your courier file in one panel. |
| /feeder · steps | items.2.title | Get Your Result | Sell every day |
| /feeder · steps | subtitle | Choose the automation you need, provide the required files or information, and let Feeder handle the repetitive work for you. | *(empty)* |
| /feeder · pricing | title | Simple plans for smarter workflows | Every tool free for 14 days |
| /feeder · pricing | note | Your plan gives you access to available Feeder automation tools. New automations may be added as the platform grows. | Feeder is for Feeder resellers and uses Feeder's product list. Selling your own products? [Retexia MetaFlow](/metaflow) has the same tools for any business. |
| /feeder · pricing | subtitle | Access Feeder automations designed to reduce repetitive work and make everyday order processing faster and easier. | Pick one tool or all of them. Nothing to pay now, and nothing is charged when the trial ends. |
| /feeder · cta | primary_cta.label | Choose a plan | See Feeder plans |
| /feeder · cta | subtitle | Pick a plan and we will be in touch within one working day. | Start your 14 free days. Your Feeder panel opens as soon as you sign up. |
| /metaflow · hero | visual | none | lingo_chat |
| /metaflow · hero | primary_cta.label | Start 14 days free | See MetaFlow plans |
| /metaflow · hero | chat.name | *(empty)* | Gadget shop |
| /metaflow · hero | chat.status | *(empty)* | Replies instantly |
| /metaflow · hero | chat.messages.0.from | *(empty)* | customer |
| /metaflow · hero | chat.messages.0.text | *(empty)* | Headset eka Galle walata delivery thiyenawada? |
| /metaflow · hero | chat.messages.1.from | *(empty)* | business |
| /metaflow · hero | chat.messages.1.text | *(empty)* | Ow, thiyenawa. Headset eka LKR 5,900, delivery LKR 350. Cash on delivery puluwan. |
| /metaflow · hero | chat.messages.2.from | *(empty)* | customer |
| /metaflow · hero | chat.messages.2.text | *(empty)* | Hari, ekak ewanna |
| /metaflow · hero | chat.messages.3.from | *(empty)* | order |
| /metaflow · hero | chat.messages.3.text | *(empty)* | Order confirmed<br>1 × Wireless headset, cash on delivery<br>LKR 6,250 with delivery<br>Added to your courier file |
| /metaflow · steps | items.2.text | Ads, comments, WhatsApp orders and courier files, every day. | Your ads go out, comments and WhatsApp customers get answers, and your courier file is ready to download. |
| /metaflow · pricing | subtitle | Pick one tool or all of them. Nothing to pay now. | Pick one tool or all of them. Nothing to pay now, and nothing is charged when the trial ends. |
| /metaflow · pricing | note | *(empty)* | MetaFlow is for any business: you add your own products and choose the columns of your courier file. Reselling Feeder products? [Retexia Feeder](/feeder) has the same tools with Feeder's product list. |
| /metaflow · cta | primary_cta.label | Choose a plan | See MetaFlow plans |
| /refund-policy · rich_text | title | Refund policy | Refund & Cancellation Policy |
| /refund-policy · rich_text | body | *(854 characters)* | Full new text: see section 11 of the SQL file |
| /refund-policy · rich_text | subtitle | Last updated: 9 October 2026 | Last updated: 13 December 2026 |

### products (3)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| Retexia Feeder | tagline | Medical Essentials. Better Access. Better Value. | Ads, comments and orders handled, for Feeder resellers |
| Retexia Feeder | description | Feeder is a modern reselling platform that connects customers with quality medical products and everyday essentials through a simple, reliable shopping experience. | For people who resell Feeder products: ads launched in one click, every comment answered, WhatsApp orders taken day and night, and every lead in one courier file. It works with Feeder's product list. |
| Retexia MetaFlow | tagline | Your products, your ads, your orders. One flow. | Ads, comments and orders handled, for any online seller |

### packages (51)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| Feeder Autopublish | badge | 14 days free | *(empty)* |
| Feeder Autopublish | cta_label | Start the 14-day free trial | Start free trial |
| Feeder Autopublish | fine_print | Free for 14 days, no payment now. Then LKR 3,400 a month. | *(empty)* |
| Feeder Auto comment | badge | 14 days free | *(empty)* |
| Feeder Auto comment | cta_label | Start the 14-day free trial | Start free trial |
| Feeder Auto comment | fine_print | Free for 14 days, no payment now. Then LKR 2,900 a month. Auto comment includes 1,200 AI answers a month; after that your backup replies answer until the 1st. | Auto comment, AI limits: 500 answers in total during the free trial; 1,200 answers a month on the paid plan. When they run out, comments get the ready-made replies you wrote until the next month starts. |
| Post Post Growth | badge | Most popular | Recommended |
| Lingo Lingo Pro | badge | Most popular | Recommended |
| Feeder Scale | badge | 14 days free | *(empty)* |
| Feeder Scale | cta_label | Start the 14-day free trial | Start free trial |
| Feeder Scale | fine_print | Free for 14 days, no payment now. Then LKR 3,900 a month. | *(empty)* |
| MetaFlow Autopublish | badge | 14 days free | *(empty)* |
| MetaFlow Autopublish | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow Autopublish | fine_print | Free for 14 days, no payment now. Then LKR 3,400 a month. | *(empty)* |
| MetaFlow Auto comment | badge | 14 days free | *(empty)* |
| MetaFlow Auto comment | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow Auto comment | fine_print | Free for 14 days, no payment now. Then LKR 2,900 a month. Auto comment includes 1,200 AI answers a month; after that your backup replies answer until the 1st. | Auto comment, AI limits: 500 answers in total during the free trial; 1,200 answers a month on the paid plan. When they run out, comments get the ready-made replies you wrote until the next month starts. |
| MetaFlow Scale | badge | 14 days free | *(empty)* |
| MetaFlow Scale | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow Scale | fine_print | Free for 14 days, no payment now. Then LKR 3,900 a month. | *(empty)* |
| Feeder Bulk create | name | Bulk create v2 | Bulk create |
| Feeder Bulk create | badge | 14 days free | *(empty)* |
| Feeder Bulk create | tagline | Facebook, TikTok and your CRM sheets → one courier file | Facebook, TikTok and your CRM sheets become one courier file |
| Feeder Bulk create | cta_label | Start the 14-day free trial | Start free trial |
| Feeder Bulk create | fine_print | Free for 14 days, no payment now. Then LKR 1,900 a month. | *(empty)* |
| MetaFlow Bulk create | badge | 14 days free | *(empty)* |
| MetaFlow Bulk create | tagline | Facebook, TikTok and your CRM sheets → one courier file, in your format | Facebook, TikTok and your CRM sheets become one courier file, in your format |
| MetaFlow Bulk create | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow Bulk create | fine_print | Free for 14 days, no payment now. Then LKR 1,900 a month. | *(empty)* |
| Feeder WhatsApp order assistant | name | Lingo Feeder | WhatsApp order assistant |
| Feeder WhatsApp order assistant | badge | 14 days free | *(empty)* |
| Feeder WhatsApp order assistant | tagline | Lingo answers your WhatsApp ad customers and takes their orders, day and night | Answers your WhatsApp ad customers and takes their orders, day and night |
| Feeder WhatsApp order assistant | cta_label | Start the 14-day free trial | Start free trial |
| Feeder WhatsApp order assistant | fine_print | Free for 14 days, no payment now. Then LKR 5,900 a month. | *(empty)* |
| Feeder WhatsApp order assistant | description | Customers who tap your Click-to-WhatsApp ads meet Lingo on your own WhatsApp number: she sends the product photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call. | Customers who tap your Click-to-WhatsApp ads are answered on your own WhatsApp number: the assistant sends the product photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call. |
| MetaFlow WhatsApp order assistant | name | Lingo | WhatsApp order assistant |
| MetaFlow WhatsApp order assistant | badge | 14 days free | *(empty)* |
| MetaFlow WhatsApp order assistant | tagline | Lingo answers your WhatsApp ad customers and takes their orders, day and night | Answers your WhatsApp ad customers and takes their orders, day and night |
| MetaFlow WhatsApp order assistant | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow WhatsApp order assistant | fine_print | Free for 14 days, no payment now. Then LKR 5,900 a month. | *(empty)* |
| MetaFlow WhatsApp order assistant | description | Customers who tap your Click-to-WhatsApp ads meet Lingo on your own WhatsApp number: she sends your product's photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call. | Customers who tap your Click-to-WhatsApp ads are answered on your own WhatsApp number: the assistant sends the product photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call. |
| Feeder All tools | badge | 14 days free | Recommended |
| Feeder All tools | tagline | Bulk create, Autopublish, Auto comment, Lingo Feeder and Scale together | Bulk create, Autopublish, Auto comment, the WhatsApp order assistant and Scale together |
| Feeder All tools | cta_label | Start the 14-day free trial | Start free trial |
| Feeder All tools | fine_print | Free for 14 days, no payment now. Then LKR 10,900 a month. During the trial: 2,000 Lingo Feeder AI replies and 500 Auto comment AI answers. | All tools, AI limits: 500 Auto comment answers and 2,000 WhatsApp assistant replies in total during the free trial; 1,200 Auto comment answers a month on the paid plan. |
| Feeder All tools | description | Every Feeder tool in one plan: create your ads in bulk, launch them on your ad accounts, answer every comment, let Lingo Feeder sell on WhatsApp, and let Scale move your budget to the ads that bring cheap leads. LKR 18,000 a month separately. | Every Feeder tool in one plan: launch your ads in one click, answer every comment, let the assistant take WhatsApp orders, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file. LKR 18,000 a month if you buy them one by one. |
| MetaFlow All tools | badge | 14 days free | Recommended |
| MetaFlow All tools | tagline | Bulk create, Autopublish, Auto comment, Lingo and Scale together | Bulk create, Autopublish, Auto comment, the WhatsApp order assistant and Scale together |
| MetaFlow All tools | cta_label | Start the 14-day free trial | Start free trial |
| MetaFlow All tools | fine_print | Free for 14 days, no payment now. Then LKR 10,900 a month. During the trial: 2,000 Lingo AI replies and 500 Auto comment AI answers. | All tools, AI limits: 500 Auto comment answers and 2,000 WhatsApp assistant replies in total during the free trial; 1,200 Auto comment answers a month on the paid plan. |
| MetaFlow All tools | description | Every MetaFlow tool in one plan: launch your ads in one click, answer every comment, let Lingo sell on WhatsApp, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file in your own format. LKR 18,000 a month separately. | Every MetaFlow tool in one plan: launch your ads in one click, answer every comment, let the assistant take WhatsApp orders, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file in your own format. LKR 18,000 a month if you buy them one by one. |

### package_features (7)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| MetaFlow Scale | label | Cost per WhatsApp order with Lingo | Cost per WhatsApp order, with the WhatsApp order assistant |
| Feeder WhatsApp order assistant | label | Lingo answers on your own WhatsApp number (official WhatsApp Cloud API), day and night | Answers on your own WhatsApp number (official WhatsApp Cloud API), day and night |
| Feeder All tools | label | Bulk create v2: every product's ads from one sheet | Bulk create: every lead in one courier file |
| Feeder Scale | label | Cost per WhatsApp order with Lingo Feeder | Cost per WhatsApp order, with the WhatsApp order assistant |
| MetaFlow WhatsApp order assistant | label | Lingo answers on your own WhatsApp number (official WhatsApp Cloud API), day and night | Answers on your own WhatsApp number (official WhatsApp Cloud API), day and night |
| Feeder All tools | label | Lingo Feeder: sells on WhatsApp day and night | WhatsApp order assistant: answers and takes orders day and night |
| MetaFlow All tools | label | Lingo: sells on WhatsApp day and night | WhatsApp order assistant: answers and takes orders day and night |

### product_features (7)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| Feeder | new | *(not there)* | Feeder's product list<br>The tools already know Feeder's products, so there is no list for you to build. |
| Feeder | new | *(not there)* | Ads in one click<br>Drop your videos or images and press Launch: campaign, ad sets, ads and lead form on Facebook, Instagram and TikTok. |
| Feeder | new | *(not there)* | Orders on WhatsApp<br>The WhatsApp order assistant answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order. |
| Feeder | new | *(not there)* | Every comment answered<br>Replies to comments on your ads and posts within a minute, and hides phone numbers, links and bad words. |
| Feeder | new | *(not there)* | Budget to what sells<br>Scale watches your cost per lead every hour, gives the winners more and stops what only spends. |
| Feeder | new | *(not there)* | One courier file<br>Facebook, TikTok and CRM leads are checked, matched to the right product and put in one courier file. |
| MetaFlow | description | Lingo answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order. | The WhatsApp order assistant answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order. |

### faqs (17)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| Plan: Do I need another Retexia product to use it? | answer | No. Create a free Retexia account (or sign in) and open plan.retexia.com. | No. [Create a free Retexia account](/signup?next=https%3A%2F%2Fplan.retexia.com) with your name and email, confirm your email, and Plan opens. Already have an account? Sign in at [plan.retexia.com](https://plan.retexia.com). |
| Home page: Do I need technical skills? | answer | No. We set everything up for you, test it and show you how it works. If you can use WhatsApp, you can use Retexia. | No. We set Lingo up for you, test it and show you how it works. Post, Feeder, MetaFlow and Plan open in your browser with simple steps to follow, and we help on WhatsApp if you get stuck. |
| Home page: How do I pay? | answer | Choose a plan and answer a few questions. Then pay by bank transfer (upload the slip in your account; we confirm it within one working day) or by card where available. We start as soon as the payment is confirmed. | [[card]]By debit or credit card through PayHere, or by bank transfer.[[/card]][[no-card]]By bank transfer: you see our bank details when you order, upload the slip in your account, and we confirm it within one working day.[[/no-card]] You pay monthly or yearly, in Sri Lankan rupees (LKR). Plans renew automatically until you cancel, and you can cancel any time from your account. |
| Home page: Where is my data kept? | answer | Your account and business details are stored securely with Supabase, a trusted cloud database. We only use your data to run the service. Read our [privacy policy](/privacy) for the details. | With Supabase, a cloud database provider, on servers in Singapore. We only use your data to run the service. Our [Privacy Policy](/privacy) has the details. |
| Lingo: Do I need a new WhatsApp number? | answer | Usually not. You can keep the number your customers already know. We move it to the official WhatsApp Business Platform during setup and explain every step first. You can also start with a new number if you prefer. | No. Lingo works on the number your customers already know. You link it once by scanning a QR code with your phone, and we help you do it. You can also start with a new number if you prefer. |
| Lingo: How long does setup take? | answer | Most businesses are live within one to three working days after payment, depending on how many products or services you have. | Usually 1–3 working days after your payment is confirmed, depending on how many products or services you have. |
| Lingo: Can I cancel? | answer | Yes. Open the request in your account and press **Cancel subscription**. Your service runs until the end of the period you paid for. | Yes, any time. Open your order in your account and press **Cancel subscription**. Lingo keeps working until the end of the period you paid for and you are not charged again. Refunds follow our [Refund & Cancellation Policy](/refund-policy). |
| Post: Can I cancel? | answer | Yes. Press **Cancel subscription** on your request in your account. Posting stops at the end of the period you paid for; your posts stay on Facebook and Instagram. | Yes, any time. Open your order in your account and press **Cancel subscription**. Posting stops at the end of the period you paid for and you are not charged again. Your posts stay on Facebook and Instagram. Refunds follow our [Refund & Cancellation Policy](/refund-policy). |
| MetaFlow: How is MetaFlow different from Feeder? | answer | Feeder is for Feeder resellers and uses Feeder's product list. MetaFlow has the same tools for any business: you add your own products and choose the columns of your courier file. | MetaFlow is for any business: you add your own products and choose the columns of your courier file. [Retexia Feeder](/feeder) has the same tools, but it is for Feeder resellers and uses Feeder's product list. |
| MetaFlow: Is it really free for 14 days? | answer | Yes. Every package is free for 14 days, with nothing to pay now. Before the trial ends we message you about continuing. | Yes. Every plan is free for 14 days and we don't ask for a card. We remind you 4 days before and 1 day before it ends. Nothing is charged when it ends: the tools stop until you choose to pay, and your setup is kept. |
| MetaFlow: Which accounts do I need? | answer | A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for Lingo. You connect them once under Connections. | A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for the WhatsApp order assistant. You connect them once under Connections. |
| Feeder: Who is Feeder for? | new | *(not there)* | Who is Feeder for?<br>People who resell Feeder products. The tools use Feeder's product list, so you don't have to add products yourself. |
| Feeder: How is Feeder different from MetaFlow? | new | *(not there)* | How is Feeder different from MetaFlow?<br>They have the same tools. Feeder is for Feeder resellers and uses Feeder's product list. With [Retexia MetaFlow](/metaflow) you add your own products and choose the columns of your courier file. |
| Feeder: Is it really free for 14 days? | new | *(not there)* | Is it really free for 14 days?<br>Yes. Every plan is free for 14 days and we don't ask for a card. We remind you 4 days before and 1 day before it ends. Nothing is charged when it ends: the tools stop until you choose to pay, and your setup is kept. |
| Feeder: How do I start? | new | *(not there)* | How do I start?<br>Choose a plan, press **Start free trial** and answer a few questions. Your Feeder panel opens straight away. There you connect your accounts and start working. |
| Feeder: Which accounts do I need? | new | *(not there)* | Which accounts do I need?<br>A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for the WhatsApp order assistant. You connect them once under Connections. |
| Feeder: How do I pay after the trial? | new | *(not there)* | How do I pay after the trial?<br>We message you about continuing and tell you how to pay. Plans are monthly or yearly, in LKR, and you can cancel any time. |

### forms (2)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| feeder-onboarding | title | Set up your Feeder | Start Feeder |
| feeder-onboarding | description | A few questions so we can set things up for you. | A few details so we can open your 14 free days. |

### form_steps (2)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| feeder-onboarding | title | Contact | About you |
| feeder-onboarding | description | Full name | How we reach you. |

### form_fields (10)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| post-onboarding · agree | label | I agree to the [Terms](/terms) and [Privacy policy](/privacy), and understand that posts I don't deny are published automatically | I understand that posts I don't deny are published automatically (I can turn this off in my Post settings) |
| lingo-onboarding · agree | is_visible | true | false |
| web-development-onboarding · agree | is_visible | true | false |
| feeder-onboarding · email_address | placeholder | cmimi@gmail.com | *(empty)* |
| feeder-onboarding · email_address | prefill_from | *(empty)* | user.email |
| feeder-onboarding · full_name | placeholder | lakshan Isuru | *(empty)* |
| feeder-onboarding · full_name | prefill_from | *(empty)* | profile.full_name |
| feeder-onboarding · phone_number | type | text | phone |
| feeder-onboarding · phone_number | placeholder | 07XXXXXXXX | +94 77 123 4567 |
| feeder-onboarding · phone_number | prefill_from | *(empty)* | profile.whatsapp |

### navigation_items (4)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| header · Get started | href | /lingo#pricing | /products |
| footer_legal · Privacy Policy | label | Privacy policy | Privacy Policy |
| footer_legal · Terms of Service | label | Terms of service | Terms of Service |
| footer_legal · Refund & Cancellation Policy | label | Refund policy | Refund & Cancellation Policy |

### order_statuses (3)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| awaiting_payment | description | Pay by bank transfer or card to start. Your request is saved; pay any time from your account. | Pay to start. Your order is saved; you can pay any time from your account. |
| trial | description | Your trial is running. Open your panel and use everything; you pay for the plan when it ends. | Your trial is running. Open your panel and use everything. Nothing is charged automatically when it ends. |
| trial_ended | description | Your trial has ended. Pay from here to keep using it; your setup is kept. | Your trial has ended and nothing was charged. Your setup is kept. |

### order_status_transitions (2)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| submitted to awaiting_payment | customer_note_template | Good news: your request is approved. Open it in your Retexia account to pay by bank transfer or card. | Good news: your request is approved. Open it in your Retexia account to see how to pay. |
| reviewing to awaiting_payment | customer_note_template | Good news: your request is approved. Open it in your Retexia account to pay by bank transfer or card. | Good news: your request is approved. Open it in your Retexia account to see how to pay. |

### site_strings (49)

| Where | Field | Now | After |
| --- | --- | --- | --- |
| product.from_price | value | From {price} a month | From {price}/month |
| error.404.text | value | The link may be old or mistyped. Let's get you back on track. | The link may be old or mistyped. Go to the home page, or tell us what you were looking for. |
| error.500.title | value | We hit a small bump | Something went wrong |
| form.optional | value | Optional | optional |
| hero.chat_label | value | Example WhatsApp conversation | Example conversation |
| order.pay.amount | value | Amount due now: {amount} (setup fee and first period). | {plan}: {total} to start{setup}, then {price} {cycle}. |
| order.pay.title | value | How to pay | Pay to start |
| order.proof.checking | value | Thank you. We are checking your payment from {date} and will confirm it soon. | Thank you. We are checking your payment from {date} and will confirm it soon. Your panel opens as soon as it's confirmed. |
| order.proof.received | value | Payment proof received | Payment slip received |
| order.proof.title | value | Already paid? Send us the slip | Paid? Send us the slip |
| contact.whatsapp_text | removed | Message us and a real person will reply. | *(removed)* |
| contact.whatsapp_title | removed | Prefer WhatsApp? | *(removed)* |
| error.404.eyebrow | removed | Page not found | *(removed)* |
| error.404.title_highlight | removed | day off | *(removed)* |
| error.404.title_start | removed | This page took a | *(removed)* |
| error.500.eyebrow | removed | Something went wrong | *(removed)* |
| onboarding.billed_monthly | removed | Billed monthly | *(removed)* |
| onboarding.billed_yearly | removed | Billed yearly | *(removed)* |
| onboarding.change_package | removed | Change package | *(removed)* |
| onboarding.change_package_text | removed | Your answers stay as they are. | *(removed)* |
| onboarding.existing_text | removed | Request {ref} is still open. You can view it, or continue below to start another. | *(removed)* |
| onboarding.existing_title | removed | You already have a {name} request | *(removed)* |
| onboarding.existing_view | removed | View it | *(removed)* |
| onboarding.meta_title | removed | Set up {name} | *(removed)* |
| onboarding.no_payment_now | removed | No payment now. We review your request first and send you the payment details. | *(removed)* |
| onboarding.not_ready_text | removed | Online sign-up for {name} opens soon. Talk to us and we will set it up for you. | *(removed)* |
| onboarding.not_ready_title | removed | Almost ready | *(removed)* |
| onboarding.package_changed | removed | Package updated | *(removed)* |
| onboarding.pay_yearly | removed | Pay yearly | *(removed)* |
| onboarding.restored_text | removed | We restored the answers you saved on this device. | *(removed)* |
| onboarding.restored_title | removed | Welcome back | *(removed)* |
| onboarding.review_text | removed | Make sure everything is right, then send your request. | *(removed)* |
| onboarding.review_title | removed | Check your answers | *(removed)* |
| onboarding.selected_package | removed | Selected package | *(removed)* |
| onboarding.start_over | removed | Start over | *(removed)* |
| onboarding.summary | removed | Your package | *(removed)* |
| onboarding.use_package | removed | Use this package | *(removed)* |
| order.pay.no_instructions | removed | We have sent the payment details to your email and WhatsApp. | *(removed)* |
| order.success.next | removed | What happens next | *(removed)* |
| order.success.ref | removed | Your reference is | *(removed)* |
| order.success.text | removed | Thank you. We will review your details and message you within one working day. | *(removed)* |
| order.success.title | removed | Request received | *(removed)* |
| order.success.whatsapp | removed | Message us about {ref} | *(removed)* |
| pricing.included | removed | Included: | *(removed)* |
| product.join_waitlist | removed | Join the waitlist | *(removed)* |
| product.learn_more | removed | Learn more | *(removed)* |
| product.status.coming_soon | removed | Coming soon | *(removed)* |
| product.status.live | removed | Available now | *(removed)* |
| theme.system | removed | System theme | *(removed)* |
