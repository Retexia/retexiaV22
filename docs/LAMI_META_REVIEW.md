# Lami and Meta: what App Review needs

Status on 25 December 2026: business verification of RETEXIA (PVT) LTD is **In review**. Until everything below is done, Lami makes posts but can't publish, read comments or show reports, and its pages say so.

## In this order

| Step | Who | What |
|---|---|---|
| 1 | You | Turn on two-factor for the second person in the Retexia portfolio (1 of 2 is still missing). |
| 2 | Meta | Business verification (in review). |
| 3 | Claude | Connect Facebook and Instagram in Lami, publish an approved post on its day, and an alert the same day if publishing fails. |
| 4 | You | Say yes to adding the testers, and connect our own test Page. |
| 5 | Claude + you | One screen recording for each permission, on our own Page. You sign in; Claude prepares the script and the test login. |
| 6 | You | Send App Review, then switch the app to Live. |
| 7 | Both | Open one published post in a private window: everybody must be able to see it. |

Meta ended the separate "access verification" step on 9 October 2026 (checked 25 December 2026), so it isn't in this list. WhatsApp has its own Tech Provider sign-up; Lami doesn't need it for posts.

## What Lami asks for

First review (publishing):

| Permission | Why Lami needs it |
|---|---|
| pages_show_list | The owner picks their Page |
| pages_read_engagement | Shows the Page's name and picture, and the linked Instagram |
| pages_manage_posts | Publishes the posts the owner approved |
| instagram_basic, instagram_content_publish | The same for Instagram |
| business_management | Meta adds it for Pages that belong to a business portfolio |

Later, only when the feature works and can be recorded: comments (pages_read_user_content, pages_manage_engagement, instagram_manage_comments), messages (pages_messaging, instagram_manage_messages), reports (read_insights, instagram_manage_insights). Meta refuses permissions it can't see being used.

`ads_management` and `ads_read` are shown in Feeder in the same first review (see PERMISSIONS.md).

## Already done

Privacy policy, terms, data deletion page and Meta's deletion callback on www.retexia.com; company name, address and phone in every footer; one Meta app for all products; REVIEWER_GUIDE.md and SCREENCAST_SCRIPTS.md for Feeder and Post.
