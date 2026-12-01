(function () {
  var S = {"signup": {"group": "Getting started", "label": "New account from zero", "try": "Tick the privacy box, type any email and password, then create the family, add the baby and your name.", "opts": {"gender": "boy", "noFamily": true, "noConsent": true, "noMyProfile": true}, "seed": {"signup": true}, "expect": "signup"}, "firstrun": {"group": "Getting started", "label": "Existing account: privacy notice first", "try": "An account made before the privacy notice agrees to it once, then lands on Today.", "opts": {"gender": "boy", "noConsent": true, "ageDays": 47}, "seed": {"family": true}, "expect": "consent"}, "newborn": {"group": "Ages and stages", "label": "Newborn \u00b7 10 days", "try": "Breastfeeds every few hours, short naps, birth weight and the first check-ups.", "opts": {"gender": "boy", "ageDays": 10}, "seed": {"family": true}, "expect": "home"}, "infant": {"group": "Ages and stages", "label": "Infant \u00b7 4 months", "try": "Longer naps, bottles of expressed milk, four months of growth and recorded vaccines.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "expect": "home"}, "solids": {"group": "Ages and stages", "label": "First foods \u00b7 6 months", "try": "Log a meal: the first tastes so far are remembered (Routine \u203a History \u203a Food).", "opts": {"gender": "boy", "ageDays": 186}, "seed": {"family": true}, "expect": "home"}, "explorer": {"group": "Ages and stages", "label": "Little explorer \u00b7 8 months", "try": "Three meals a day, two naps, crawling and sitting in Memories.", "opts": {"gender": "girl", "ageDays": 248}, "seed": {"family": true}, "expect": "home"}, "toddler": {"group": "Ages and stages", "label": "Toddler \u00b7 18 months", "try": "Meals and snacks, potty tries, one nap, first words and first steps.", "opts": {"gender": "boy", "ageDays": 548}, "seed": {"family": true}, "expect": "home"}, "twins": {"group": "More than one child", "label": "Twins \u00b7 2 months", "try": "Tap a name in the family strip to switch; logs offer 'Also for' the other twin.", "opts": {"gender": "boy", "twins": true, "ageDays": 62}, "seed": {"family": true, "names": ["Aarav", "Anaya"]}, "expect": "twins"}, "siblings": {"group": "More than one child", "label": "Siblings \u00b7 2 years and a newborn", "try": "Aarav is two, Meera is 12 days old: switch between them and see each one's own day.", "opts": {"gender": "boy", "ageDays": 731}, "seed": {"family": true, "names": ["Aarav"], "sibling": {"name": "Meera", "ageDays": 12, "gender": "girl"}}, "expect": "siblings"}, "growth": {"group": "Journeys", "label": "Growth journey", "try": "Weight, length and head over nine months on the chart; tap each card to switch.", "opts": {"gender": "girl", "ageDays": 280}, "seed": {"family": true}, "start": "go('growth')", "expect": "growth"}, "health": {"group": "Journeys", "label": "Health journey", "try": "A medicine plan with today's doses; then Vaccines (given doses) and Visits (appointment, doctor's note).", "opts": {"gender": "boy", "ageDays": 150}, "seed": {"family": true}, "start": "careTab='meds';go('health')", "expect": "health"}, "routines": {"group": "Journeys", "label": "Routines and reminders", "try": "Tasks for today, a repeating one, and one done by Rahul. The bell opens the inbox.", "opts": {"gender": "girl", "ageDays": 95}, "seed": {"family": true}, "start": "go('tasks')", "expect": "tasks"}, "inbox": {"group": "Journeys", "label": "Notification inbox", "try": "A task, a medicine dose, an appointment and the weekly summary, as they arrive on the phone.", "opts": {"gender": "girl", "ageDays": 95}, "seed": {"family": true}, "start": "go('notifications')", "expect": "inbox"}, "memories": {"group": "Journeys", "label": "Memories journey", "try": "Photos and milestones by month; try Firsts (first words, first tastes) and Albums.", "opts": {"gender": "boy", "ageDays": 560}, "seed": {"family": true}, "start": "go('memories')", "expect": "memories"}, "owner": {"group": "People and roles", "label": "Parent (owner)", "try": "Diksha owns the family space: invite people, change roles, everything is open.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "start": "go('more');setTimeout(function(){var d=document.querySelector('details[data-fold=family]');if(d){d.open=true;d.scrollIntoView({block:'start'})}},450)", "expect": "more"}, "coparent": {"group": "People and roles", "label": "Co-parent", "try": "Rahul owns the space; Diksha is a parent: logs everything, can't remove the owner.", "opts": {"gender": "girl", "ageDays": 122, "myRole": "parent"}, "seed": {"family": true}, "start": "go('more');setTimeout(function(){var d=document.querySelector('details[data-fold=family]');if(d){d.open=true;d.scrollIntoView({block:'start'})}},450)", "expect": "more"}, "helper": {"group": "People and roles", "label": "Helper Mode \u00b7 grandparent", "helper": true, "try": "Nani looks after the twins: big buttons, the parent's note, and a handover at the end.", "opts": {"gender": "girl", "twins": true, "ageDays": 62, "myRole": "caregiver", "myHealth": false, "careNotes": [{"id": "rv-note", "family_id": "fam1", "baby_id": null, "kind": "instruction", "body": "Bottle at 4 pm, then a nap. Call me if the temperature is above normal.", "author": "user-partner", "created_at": "2026-11-29T09:00:00.000Z"}]}, "seed": {"family": true, "names": ["Myra", "Anaya"], "people": {"me": {"display_name": "Kamala (Nani)", "parent_role": "other"}}}, "expect": "helper"}, "caregiver": {"group": "People and roles", "label": "Nanny with medicine access", "try": "Sunita can log care and give the planned medicine doses; family settings stay with the parents.", "opts": {"gender": "boy", "myRole": "caregiver", "myHealth": true, "ageDays": 125}, "seed": {"family": true, "people": {"me": {"display_name": "Sunita (nanny)", "parent_role": "other"}}}, "start": "careTab='meds';go('health')", "expect": "health"}, "viewer": {"group": "People and roles", "label": "Viewer (can see, can't add)", "try": "An uncle who can look: no log buttons, nothing to change.", "opts": {"gender": "boy", "myRole": "viewer", "ageDays": 95}, "seed": {"family": true, "people": {"me": {"display_name": "Vikram (uncle)", "parent_role": "other"}}}, "expect": "home"}, "privacy": {"group": "People and roles", "label": "Privacy and account", "try": "Download my data and Delete my account work here against the fake database only.", "opts": {"gender": "girl", "ageDays": 122}, "seed": {"family": true}, "start": "go('more');setTimeout(openPrivacy,300)", "expect": "privacy"}, "slow": {"group": "Conditions", "label": "Slow connection", "try": "Every request waits 1.5 seconds: see the placeholders and instant saves.", "opts": {"gender": "boy", "ageDays": 70, "latency": 1500}, "seed": {"family": true}, "expect": "home"}, "offline": {"group": "Conditions", "label": "Offline after opening", "try": "The phone drops offline: log a feed or diaper, then tap the yellow pill to reconnect and watch it sync.", "opts": {"gender": "boy", "ageDays": 70}, "seed": {"family": true}, "start": "__reviewOffline(true)", "expect": "offline"}, "nightcare": {"group": "Conditions", "label": "Night Care (11:20 pm)", "night": true, "try": "The night Today: Feed, Diaper, Sleep and Dreamland only; 'Show full Today' brings back the rest.", "opts": {"gender": "girl", "ageDays": 40}, "seed": {"family": true}, "expect": "nightcare"}, "expecting": {"group": "Getting started", "label": "Expecting a baby (due in 6 weeks)", "try": "Chapter 0 'Waiting for you', made the way the app makes it ('We're expecting' with a due date): invite your partner or a caregiver, tick or add hospital-bag items, then 'Our baby has arrived' with the real birth date to start the newborn chapter. Nothing to log before then.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Baby", "gender": "girl", "m": 0, "dueInDays": 42, "profile": "typical", "dec": {}}], "pane": "today", "clock": "day", "empty": true, "ready": true}, "expect": "expecting"}, "expecting-older-records": {"group": "Getting started", "label": "Expecting: records from an older app version", "try": "Rahul's phone still had the older app and saved a diaper and a medicine record for the expected baby. Today shows one calm notice; 'Review them' lists them read-only. Reviewing confirms nothing and starts no reminder.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Baby", "gender": "girl", "m": 0, "dueInDays": 42, "profile": "typical", "dec": {}}], "pane": "today", "clock": "day", "empty": true, "ready": true}, "expect": "expecting-old", "start": "(function(){var t=Date.now(),mk=function(id,kind,title,details,data,h){return {id:id,family_id:baby.family_id,baby_id:baby.id,kind:kind,title:title,details:details,data:data,occurred_at:new Date(t-h*3600000).toISOString(),created_at:new Date(t).toISOString(),created_by:'user-partner',in_progress:false,ended_at:null}};__db.activities.push(mk('rv-old-1','diaper','Wet',null,{},5),mk('rv-old-2','medicine','Vitamin D drops','Medicine status: Given',{status:'Given',written_direct:true},3));homeCache=null;renderHome()})()"}, "empty": {"group": "Getting started", "label": "New family, nothing logged yet", "try": "Kiara is 12 days old and nothing has been recorded: see Today's empty states, then log a first feed.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Kiara", "gender": "girl", "m": 0, "d": 12, "profile": "typical", "dec": {}}], "pane": "today", "clock": "day", "empty": true}, "expect": "empty"}, "premature": {"group": "Ages and stages", "label": "Premature baby \u00b7 2 months (born at 32 weeks)", "try": "Born at 32 weeks (in Health \u203a medical profile). Corrected age is built but OFF until clinical review, so the app uses the age from the birth date. Breast and expressed-milk bottles.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Ira", "gender": "girl", "m": 2, "d": 0, "profile": "premature", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}}, "milk": "Expressed milk", "gest": 32}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "bottle", "diaper"], "records": ["breast", "bottle"], "gest": 32}}, "triplets": {"group": "More than one child", "label": "Triplets \u00b7 4 months", "try": "Aarav breastfeeds, Anaya has formula, Ira has both: switch between them in the family strip; 'Also for' offers the other two.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 4, "d": 0, "profile": "breast_excl", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}}}, {"name": "Anaya", "gender": "girl", "m": 4, "d": 0, "profile": "formula", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}}, "milk": "Formula"}, {"name": "Ira", "gender": "girl", "m": 4, "d": 0, "profile": "combination", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}}, "milk": "Formula"}], "pane": "today", "clock": "day"}, "expect": "multi", "promise": {"n": 3, "sameAge": true}}, "three-children": {"group": "More than one child", "label": "Three children \u00b7 4 years, 2 years and 3 weeks", "try": "Kabir (4, preview chapter), Aarav (2, potty and meals) and Meera (3 weeks, night feeds): three different Todays in one family.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Kabir", "gender": "boy", "m": 48, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "no_diapers", "sinceM": 40}, "sleep.naps": {"v": "no", "sinceM": 34}}}, {"name": "Aarav", "gender": "boy", "m": 26, "d": 0, "profile": "diapers_potty", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "both", "sinceM": 24}}}, {"name": "Meera", "gender": "girl", "m": 0, "d": 21, "profile": "breast_excl", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}}}], "pane": "today", "clock": "day"}, "expect": "multi", "promise": {"n": 3, "sameAge": false}}, "returning-parent": {"group": "Families over time", "label": "Back after 4 days away", "try": "Diksha was away for 4 days; Rahul kept logging. 'Since you last checked' sums up what happened while she was away.", "opts": {"lastSeenHoursAgo": 96}, "seed": {"family": true}, "journey": {"kids": [{"name": "Myra", "gender": "girl", "m": 9, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}}}], "pane": "today", "clock": "day", "awayDays": 4}, "expect": "returning"}, "quiet-days": {"group": "Families over time", "label": "Nothing logged for 5 days", "try": "The family stopped logging 5 days ago. Nothing is concluded from the gap: lanes, settings and decisions stay as they were.", "opts": {}, "seed": {"family": true}, "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 14, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}}}], "pane": "today", "clock": "day", "shiftDays": 5}, "expect": "quiet"}, "permission-change": {"group": "People and roles", "label": "Access narrowed to one child", "try": "Sunita (nanny) looks after the twins. Tap the yellow pill: Diksha narrows her access to Anaya only, and this phone drops Aarav at once.", "opts": {"myRole": "caregiver", "myHealth": true}, "seed": {"family": true, "people": {"me": {"display_name": "Sunita (nanny)", "parent_role": "other"}}}, "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 14, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}}}, {"name": "Anaya", "gender": "girl", "m": 14, "d": 0, "profile": "bottle_and_cup", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "both", "sinceM": 13}, "reminder.feed_estimate": {"v": "on", "sinceM": 13}}, "milk": "Formula"}], "pane": "today", "clock": "day", "narrow": true}, "start": "__reviewNarrowPill()", "expect": "permission"}, "journey-0m": {"group": "Same child, growing up", "label": "Aarav \u00b7 newborn (10 days)", "try": "Breast and Bottle lead Quick log, Diaper next; the app asks how Aarav is fed. Night feeds every few hours.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 0, "d": 10, "profile": "typical", "dec": {}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "bottle", "diaper", "sleep"], "first": "breast", "noLanes": ["food", "potty", "cup"], "records": ["breast", "diaper", "nap"], "noRecords": ["food", "potty", "cup"], "question": "feeding_methods", "chapter": 1}, "jtab": true, "opts": {}, "seed": {"family": true}, "app": true}, "journey-6m": {"group": "Same child, growing up", "label": "Aarav \u00b7 6 months", "try": "Food joins Quick log beside Breast (milk keeps its place); first tastes in Routine. Bottle stepped back on the family's answer.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 6, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "food", "diaper", "sleep"], "first": "breast", "noLanes": ["bottle", "potty"], "records": ["breast", "food", "diaper", "nap"], "noRecords": ["potty", "bottle"], "chapter": 4}, "jtab": true, "opts": {}, "seed": {"family": true}, "app": true}, "journey-12m": {"group": "Same child, growing up", "label": "Aarav \u00b7 1 year", "try": "Meals now lead Today; Breast and Cup stay. The app asks once whether to keep feed time estimates (nothing changes until you answer).", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 12, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "breast", "cup", "diaper", "sleep"], "first": "food", "noLanes": ["potty"], "records": ["food", "breast", "cup", "diaper", "nap"], "noRecords": ["potty"], "question": "feed_estimates", "chapter": 6}, "jtab": true, "opts": {}, "seed": {"family": true}, "app": true}, "journey-24m": {"group": "Same child, growing up", "label": "Aarav \u00b7 2 years", "try": "Meals, Cup, Diaper and Potty side by side; Breast moved out on the family's word (one tap brings it back). One nap.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 24, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "both", "sinceM": 23}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "cup", "diaper", "potty", "sleep"], "first": "food", "noLanes": ["breast", "bottle"], "records": ["food", "cup", "diaper", "potty", "nap"], "noRecords": ["breast", "bottle"], "chapter": 8}, "jtab": true, "opts": {}, "seed": {"family": true}, "app": true}, "journey-36m": {"group": "Same child, growing up", "label": "Aarav \u00b7 3 years", "try": "Potty by day, a diaper only at night, no naps (Sleep reads 'Bedtime and wake-up'). Breastfeeding is in 'Brought back any time'.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 36, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "night_only", "sinceM": 32}, "sleep.naps": {"v": "no", "sinceM": 34}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "cup", "potty", "sleep"], "first": "food", "noLanes": ["breast", "bottle", "diaper"], "records": ["food", "cup", "potty", "night"], "noRecords": ["breast", "bottle", "nap"], "chapter": 9}, "jtab": true, "opts": {}, "seed": {"family": true}, "app": true}, "journey-48m": {"group": "Same child, growing up", "label": "Aarav \u00b7 4 years (preview)", "try": "PREVIEW ONLY: chapter 9 is architecture, nothing new is switched on after 36 months.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 48, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "no_diapers", "sinceM": 40}, "sleep.naps": {"v": "no", "sinceM": 34}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "cup", "potty", "sleep"], "first": "food", "noLanes": ["diaper", "breast"], "records": ["food", "potty"], "noRecords": ["breast", "diaper", "nap"], "chapter": 9}, "jtab": true, "opts": {}, "seed": {"family": true}}, "journey-60m": {"group": "Same child, growing up", "label": "Aarav \u00b7 5 years (preview)", "try": "PREVIEW ONLY: the same as 4 years; the WHO growth charts end at 60 months.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 60, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "no_diapers", "sinceM": 40}, "sleep.naps": {"v": "no", "sinceM": 34}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "potty", "sleep"], "noLanes": ["diaper", "breast"], "records": ["food", "potty"], "noRecords": ["breast", "diaper"], "chapter": 9}, "jtab": true, "opts": {}, "seed": {"family": true}}, "food-before": {"group": "Milk and food", "label": "Before \u00b7 milk only (5 months)", "try": "Only milk is recorded. 'Getting ready for first foods' is prepared a month ahead (product copy only); Food is in the + menu, not a lane yet.", "journey": {"kids": [{"name": "Myra", "gender": "girl", "m": 5, "d": 0, "profile": "breast_excl", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "diaper"], "noLanes": ["food"], "records": ["breast"], "noRecords": ["food"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "food-during": {"group": "Milk and food", "label": "During \u00b7 foods added (7 months)", "try": "Food joins Quick log after the milk lanes; meals are a few spoons; Breast stays first.", "journey": {"kids": [{"name": "Myra", "gender": "girl", "m": 7, "d": 0, "profile": "started_foods", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "food"], "first": "breast", "records": ["breast", "food"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "food-after": {"group": "Milk and food", "label": "After \u00b7 meals lead (15 months)", "try": "Meals lead Today and Right Now; milk (Breast, Cup) stays one tap away in Quick log.", "journey": {"kids": [{"name": "Myra", "gender": "girl", "m": 15, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "breast", "cup"], "first": "food", "records": ["food", "breast", "cup"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-1-diapers": {"group": "Diapers and potty", "label": "1 \u00b7 Diapers only (18 months)", "try": "No potty decision yet: Potty waits quietly near the top of the + menu, right after Food (no message); Diaper is the lane.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 18, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "yes", "sinceM": 1}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}}}], "pane": "quicklog", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["diaper"], "noLanes": ["potty"], "records": ["diaper"], "noRecords": ["potty"], "sheetFirst": "potty"}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-2-exploring": {"group": "Diapers and potty", "label": "2 \u00b7 Exploring the potty (21 months)", "try": "The family said 'exploring': Potty sits beside Diaper; a few tries a day, diapers as usual.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 21, "d": 0, "profile": "exploring_potty", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "exploring", "sinceM": 21}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["diaper", "potty"], "records": ["diaper", "potty"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-3-both": {"group": "Diapers and potty", "label": "3 \u00b7 Diapers and potty (26 months)", "try": "Both in daily use: Diaper and Potty lanes, Helper shows both.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 26, "d": 0, "profile": "diapers_potty", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "both", "sinceM": 24}}}], "pane": "helper", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["diaper", "potty"], "records": ["diaper", "potty"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-4-mostly-day": {"group": "Diapers and potty", "label": "4 \u00b7 Mostly potty by day (30 months)", "try": "Potty now comes before Diaper; a couple of day diapers and a night diaper are still recorded.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 30, "d": 0, "profile": "mostly_potty", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "mostly_potty_day", "sinceM": 29}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["potty", "diaper"], "records": ["potty", "diaper"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-5-night-day": {"group": "Diapers and potty", "label": "5 \u00b7 Diapers only at night: daytime (33 months)", "try": "At 2:30 pm the toilet lane is Potty; Diaper waits in the + menu by day (nothing was removed).", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 33, "d": 0, "profile": "night_diapers", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "night_only", "sinceM": 32}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["potty"], "noLanes": ["diaper"], "records": ["potty", "diaper"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-5-night-night": {"group": "Diapers and potty", "label": "5 \u00b7 Diapers only at night: night-time (33 months)", "try": "The same child at 11:20 pm: Diaper is back in Quick log for the night, because night diapers are expected use.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 33, "d": 0, "profile": "night_diapers", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "night_only", "sinceM": 32}}}], "pane": "today", "clock": "night"}, "expect": "journey", "promise": {"lanes": ["potty", "diaper"], "records": ["potty", "diaper"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-6-no-diapers": {"group": "Diapers and potty", "label": "6 \u00b7 No regular diaper use (36 months)", "try": "Diaper moved out of daily view on the family's word: it is under 'Brought back any time' in the + menu and in settings.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 36, "d": 0, "profile": "no_diapers", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "no_diapers", "sinceM": 35}}}], "pane": "quicklog", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["potty"], "noLanes": ["diaper"], "records": ["potty"], "noRecords": ["diaper"], "restorable": ["diaper"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "potty-7-diapers-back": {"group": "Diapers and potty", "label": "7 \u00b7 Diapers again for now (36 months)", "try": "The family chose 'Diapers again for now': Diaper is back in Quick log, Potty stays. No 'regression' wording anywhere.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 36, "d": 0, "profile": "diaper_back", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "diaper_back", "sinceM": 35.5}}}], "pane": "carefit", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["diaper", "potty"], "records": ["diaper"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "cup-before": {"group": "Bottle and cup", "label": "Before \u00b7 bottle (12 months)", "try": "Formula bottles; Cup is a method chip in the feed form, not a lane (no nudges, no timing).", "journey": {"kids": [{"name": "Anaya", "gender": "girl", "m": 12, "d": 0, "profile": "bottle_to_cup", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}}, "milk": "Formula"}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["bottle"], "noLanes": ["cup"], "records": ["bottle"], "noRecords": ["cup"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "cup-during": {"group": "Bottle and cup", "label": "During \u00b7 bottle and cup (15 months)", "try": "The family said 'both': Bottle and Cup lanes side by side.", "journey": {"kids": [{"name": "Anaya", "gender": "girl", "m": 15, "d": 0, "profile": "bottle_and_cup", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "both", "sinceM": 13}, "reminder.feed_estimate": {"v": "on", "sinceM": 13}}, "milk": "Formula"}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["bottle", "cup"], "records": ["bottle", "cup"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "cup-after": {"group": "Bottle and cup", "label": "After \u00b7 mostly cup (18 months)", "try": "'Mostly cup': Cup comes before Bottle; the bedtime bottle still has its lane.", "journey": {"kids": [{"name": "Anaya", "gender": "girl", "m": 18, "d": 0, "profile": "bottle_to_cup", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 16}, "reminder.feed_estimate": {"v": "on", "sinceM": 16}}, "milk": "Formula"}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["cup", "bottle"], "records": ["cup", "bottle"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "naps-before": {"group": "Naps", "label": "Before \u00b7 one nap (30 months)", "try": "One afternoon nap a day in Routine; Sleep is 'Sleep'.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 30, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "mostly_potty_day", "sinceM": 29}}}], "pane": "routine", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["sleep"], "records": ["nap", "night"]}, "jtab": true, "opts": {}, "seed": {"family": true}}, "naps-after": {"group": "Naps", "label": "After \u00b7 no regular naps (34 months)", "try": "The family said there are no regular naps: Sleep reads 'Bedtime and wake-up'; naps can still be logged.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 34, "d": 0, "profile": "no_naps", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "both", "sinceM": 23}, "sleep.naps": {"v": "no", "sinceM": 30}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["sleep"], "records": ["night"], "noRecords": ["nap"], "napsOff": true}, "jtab": true, "opts": {}, "seed": {"family": true}}, "twins-different": {"group": "Children with their own preferences", "label": "Twins, different preferences (22 months)", "try": "Aarav: breastfed, diapers. Anaya: formula bottles, exploring the potty. Switch child: each has their own Quick log and settings.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 22, "d": 0, "profile": "breast_toddler", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 12}, "reminder.feed_estimate": {"v": "on", "sinceM": 13}, "potty.stage": {"v": "not_started", "sinceM": 21.5}}, "nightFeed": true}, {"name": "Anaya", "gender": "girl", "m": 22, "d": 0, "profile": "bottle_and_cup", "dec": {"feeding.breast": {"v": "no", "sinceM": 0}, "feeding.bottle": {"v": "yes", "sinceM": 0}, "feeding.food": {"v": "yes", "sinceM": 6}, "reminder.feed_estimate": {"v": "on", "sinceM": 13}, "potty.stage": {"v": "exploring", "sinceM": 21.5}}, "milk": "Formula"}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["breast", "diaper"], "noLanes": ["bottle", "potty"], "records": ["breast", "diaper"], "noRecords": ["bottle", "potty"], "other": {"lanes": ["bottle", "diaper", "potty"], "noLanes": ["breast"], "records": ["bottle", "potty"], "noRecords": ["breast"]}}, "jtab": true, "opts": {}, "seed": {"family": true}}, "siblings-different": {"group": "Children with their own preferences", "label": "Siblings \u00b7 3 years and 2 months", "try": "Aarav (3) has meals, potty and no naps; Meera (2 months) breastfeeds with diapers. One family, two Quick logs.", "journey": {"kids": [{"name": "Aarav", "gender": "boy", "m": 36, "d": 0, "profile": "typical", "dec": {"feeding.breast": {"v": "past", "sinceM": 20}, "feeding.bottle": {"v": "no", "sinceM": 1}, "feeding.food": {"v": "yes", "sinceM": 6}, "feeding.cup": {"v": "cup", "sinceM": 10}, "reminder.feed_estimate": {"v": "off", "sinceM": 14}, "potty.stage": {"v": "night_only", "sinceM": 32}, "sleep.naps": {"v": "no", "sinceM": 34}}}, {"name": "Meera", "gender": "girl", "m": 2, "d": 0, "profile": "breast_excl", "dec": {"feeding.breast": {"v": "yes", "sinceM": 0}, "feeding.bottle": {"v": "no", "sinceM": 0}}}], "pane": "today", "clock": "day"}, "expect": "journey", "promise": {"lanes": ["food", "potty"], "noLanes": ["breast"], "records": ["food", "potty"], "noRecords": ["breast"], "other": {"lanes": ["breast", "diaper"], "noLanes": ["food", "potty"], "records": ["breast", "diaper"], "noRecords": ["food", "potty"]}}, "jtab": true, "opts": {}, "seed": {"family": true}}}, q = new URLSearchParams(location.search), id = q.get('s') || 'newborn', sc = S[id] || (id === 'journey' ? { label: 'Growing Journey', opts: {}, seed: { family: true } } : S.newborn);
  var mode = q.get('mode'), night = !!sc.night || mode === 'night';
  // Growing Journey: the hub's playground sends the whole child set-up in ?j= (ages, decisions, pane, clock);
  // a journey scenario carries its own. Each journey page keeps its phone storage in memory, so the hub's side-by-side
  // panes (one family, several screens at once) never share or overwrite each other's phone copies.
  var JR = null; try { if (q.get('j')) JR = JSON.parse(q.get('j')); } catch (e) {}
  if (!JR && sc.journey) JR = JSON.parse(JSON.stringify(sc.journey));
  if (JR) { if (q.get('pane')) JR.pane = q.get('pane'); if (q.get('clock')) JR.clock = q.get('clock'); if (q.get('child')) JR.show = +q.get('child'); }
  if (JR || q.get('iso') === '1') {
    var Mem = function () {}; Mem.prototype.getItem = function (k) { return Object.prototype.hasOwnProperty.call(this, k) ? this[k] : null; };
    Mem.prototype.setItem = function (k, v) { this[k] = String(v); }; Mem.prototype.removeItem = function (k) { delete this[k]; };
    Mem.prototype.clear = function () { var s = this; Object.keys(s).forEach(function (k) { delete s[k]; }); };
    Mem.prototype.key = function (i) { return Object.keys(this)[i] || null; };
    Object.defineProperty(Mem.prototype, 'length', { get: function () { return Object.keys(this).length; } });
    var mem = new Mem(); try { Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return mem; } }); } catch (e) {}
  }
  // Journey clock: 2:30 PM (day) or 11:20 PM (night) today, so a page looks the same whenever it is opened.
  var clockAt = JR && JR.clock === 'night' ? [23, 20] : JR && JR.clock !== 'real' ? [14, 30] : null;
  try {
    if (localStorage.getItem('review.s') !== id || q.get('fresh') === '1') {
      Object.keys(localStorage).filter(function (k) { return /^bc\./.test(k); }).forEach(function (k) { localStorage.removeItem(k); });
      localStorage.setItem('review.s', id);
      try { sessionStorage.removeItem('kb.ncOff'); } catch (e) {}
    }
    if (q.get('lang')) localStorage.setItem('kb.lang', q.get('lang'));
    if (night) localStorage.setItem('bc.mode', 'clock'); else if (mode) localStorage.setItem('bc.mode', mode);
    if (sc.helper) localStorage.setItem('bc.helper.user-me', '1'); else localStorage.removeItem('bc.helper.user-me');
  } catch (e) {}
  // Night Care follows the phone's clock (9 PM to 6 AM, "Night by the clock"). To review it at any hour, this copy
  // alone moves the clock to 11:20 PM tonight (the app's own rule is unchanged). Journey pages use a fixed clock too.
  function moveClock(hh, mm) {
    var Real = Date, d = new Real(); d.setHours(hh, mm, 0, 0); var off = d.getTime() - Real.now();
    var Fake = function () { var a = arguments; if (!(this instanceof Fake)) return new Real(Real.now() + off).toString();
      return a.length ? new (Function.prototype.bind.apply(Real, [null].concat([].slice.call(a))))() : new Real(Real.now() + off); };
    Fake.prototype = Real.prototype; Fake.now = function () { return Real.now() + off; }; Fake.parse = Real.parse; Fake.UTC = Real.UTC;
    window.Date = Fake;
  }
  if (clockAt) moveClock(clockAt[0], clockAt[1]);
  else if (night) { var hr = new Date().getHours(); if (!(hr >= 21 || hr < 6)) moveClock(23, 20); }
  // The new-account scenario arrives as if from the website's "Open the app" button, so the app shows "New account".
  if (sc.seed && sc.seed.signup && !q.has('from')) history.replaceState(null, '', location.pathname + location.search + '&from=site');
  var opts = JSON.parse(JSON.stringify(sc.opts || {}));
  if (JR) {
    // Calendar-accurate birth dates: "24 months" is the date 24 calendar months before today (born on the 31st, the
    // month lands on the last day of a shorter month), minus any extra days; an expected child has a due date ahead.
    // The app then works the age out itself from the birth date, exactly as it does for a family.
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; }, now = new Date();
    var dim = function (y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
    var back = function (months, days) {
      var m0 = now.getMonth() - months, yy = now.getFullYear() + Math.floor(m0 / 12), mm = ((m0 % 12) + 12) % 12 + 1;
      var t = new Date(yy, mm - 1, Math.min(now.getDate(), dim(yy, mm)), 12); t.setDate(t.getDate() - (days || 0));
      return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate());
    };
    JR.kids.forEach(function (k) { k.dob = k.dueInDays ? back(0, -k.dueInDays) : back(Math.floor(k.m), k.d || 0); });
    opts.ageDays = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) - new Date(JR.kids[0].dob + 'T12:00:00')) / 86400000);
    opts.gender = JR.kids[0].gender;
    try {
      if (JR.pane === 'helper') localStorage.setItem('bc.helper.user-me', '1');
      if (JR.show) localStorage.setItem('bc.child.user-me', 'baby' + (JR.show + 1));
    } catch (e) {}
  }
  window.__MOCK_OPTS = opts;
  // ?embrace=motion previews the Living Embrace MOTION for the owner's review (the app shows the approved still until
  // the manifest says motion: "approved")
  if (q.get('embrace') === 'motion') window.KB_EMBRACE_MOTION_PREVIEW = true;
  // Journey panes open the real screen with the app's own functions, once Today has opened.
  var PANE_START = { quicklog: "openQuickMenu()", routine: "routineTab='log';go('routine')", inbox: "go('notifications')", carefit: "openCareFit()", timeline: "openGrowingUp()",
    nextup: "__reviewScrollNext()" };
  var start = sc.start || null; if (JR && PANE_START[JR.pane]) start = PANE_START[JR.pane];
  window.__REVIEW = { scenario: id, label: sc.label, seed: JR ? Object.assign({}, sc.seed || {}, { family: true, journey: JR }) : sc.seed || null, start: start, journey: JR };
})();

window.__photoSvg = function (key) {   // the server's sample photo, drawn here (same soft colours, marked 'sample photo')
  var tones = [["#DDF3EC","#A2CEC5"],["#FBE2D2","#E9B596"],["#FBEFC9","#E3C9A0"],["#E6E1F5","#B8ACDF"],["#D5F0EE","#72C4B9"]], h = 0;
  for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  var t = tones[h % tones.length];
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="300" cy="110" r="46" fill="#fff" opacity=".55"/><path d="M0 330 L120 210 L210 290 L280 230 L400 330 L400 400 L0 400Z" fill="#fff" opacity=".4"/><text x="200" y="372" font-family="system-ui,sans-serif" font-size="20" text-anchor="middle" fill="#0B3536" opacity=".55">sample photo</text></svg>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
};
// In-memory stand-in for supabase-js, just enough for Baby Companion's queries.
(function () {
  const ME = "user-me", PARTNER = "user-partner";
  const now = Date.now(), H = 3600000, M = 60000;
  const iso = t => new Date(t).toISOString();
  const opts = window.__MOCK_OPTS || {};
  let idn = 1; const id = () => "id-" + (idn++);
  const db = {
    families: [{ id: "fam1", name: "Our family", invite_code: "A1B2C3D4E5" }],
    family_members: opts.noFamily ? [] : [{ family_id: "fam1", user_id: ME, role: opts.myRole || "owner", all_children: opts.myKids ? false : true, health_access: opts.myHealth ?? true }, { family_id: "fam1", user_id: PARTNER, role: opts.myRole === "owner" || !opts.myRole ? "parent" : "owner", all_children: true, health_access: true }],
    member_child_access: opts.myKids ? opts.myKids.map(b => ({ family_id: "fam1", user_id: ME, baby_id: b })) : [],
    family_invites: [],
    profiles: [...(opts.noMyProfile ? [] : [{ user_id: ME, display_name: "Diksha", parent_role: "mother", last_seen_at: opts.lastSeenHoursAgo ? iso(now - opts.lastSeenHoursAgo * H) : iso(now - 60000) }]), { user_id: PARTNER, display_name: "Rahul", parent_role: "father", last_seen_at: null }],
    reminder_rules: (opts.rules || []).map(r => ({ id: id(), family_id: "fam1", baby_id: "baby1", ...r })),
    notification_prefs: [],
    notifications: (opts.notes || []).map(n => ({ id: id(), user_id: ME, family_id: "fam1", baby_id: "baby1", kind: "feeding", body: "", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null, created_at: iso(now - (n.minsAgo || 1) * M), ...n })),
    push_subscriptions: [], ai_usage: [],
    growth_records: [], vaccinations: [], appointments: [], medications: [], medical_profiles: [],
    // Child care profiles (Growing Journey V2): opts.careProfile = { baby1: { "potty.stage": "night_only" } } (decided 1 Jan 2026)
    child_care_profiles: Object.entries(opts.careProfile || {}).map(([b, o]) => ({ baby_id: b, family_id: "fam1", version: 1, updated_at: iso(now),
      prefs: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === "object" ? v : { v, at: "2026-01-01T00:00:00.000Z", by: PARTNER }])) })),
    baby_milestones: [], baby_foods: [], baby_words: [], albums: [], album_items: [], ai_messages: [], care_notes: opts.careNotes || [], care_note_acks: [], dose_record_corrections: [], medicine_duplicates_held: [], activity_duplicates_held: [], feedback: [],
    babies: [{ id: "baby1", family_id: "fam1", name: "Aarav", date_of_birth: new Date(now - (opts.ageDays ?? 47) * 86400000).toISOString().slice(0, 10), gender: opts.gender ?? "boy", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: opts.autoTasks ?? true, created_at: iso(now - 40 * 86400000) }].concat(opts.twins ? [{ id: "baby2", family_id: "fam1", name: "Anaya", date_of_birth: new Date(now - (opts.ageDays ?? 47) * 86400000).toISOString().slice(0, 10), gender: "girl", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: opts.autoTasks ?? true, created_at: iso(now - 40 * 86400000 + 1000) }] : [])
      // Triplets (additive): a third child born the same day. opts.siblings adds children of other ages: [{ name, ageDays, gender }]
      .concat(opts.triplets ? [{ id: "baby3", family_id: "fam1", name: "Ira", date_of_birth: new Date(now - (opts.ageDays ?? 47) * 86400000).toISOString().slice(0, 10), gender: "girl", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: opts.autoTasks ?? true, created_at: iso(now - 40 * 86400000 + 2000) }] : [])
      .concat((opts.siblings || []).map((k, i) => ({ id: "sib" + (i + 1), family_id: "fam1", name: k.name, date_of_birth: new Date(now - k.ageDays * 86400000).toISOString().slice(0, 10), gender: k.gender || "girl", photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: false, created_at: iso(now - 40 * 86400000 + 3000 + i) }))),
    activities: [
      { kind: "feeding", title: "Breastfeeding", details: "Side: Left · Duration: 15 min", occurred_at: iso(now - 2.3 * H), created_by: PARTNER },
      { kind: "diaper", title: "Wet + poop", details: "Diaper colour: Mustard · Consistency: Soft", occurred_at: iso(now - 50 * M), created_by: ME },
      { kind: "sleep", title: "Nap", details: "Duration: 45 min", occurred_at: iso(now - 4 * H), ended_at: iso(now - 3.25 * H), created_by: ME },
      { kind: "bath", title: "Sponge bath", details: "", occurred_at: iso(now - 5 * H), created_by: PARTNER },
      { kind: "note", title: "Milestone", details: "First smile! · Photo: fam1/baby1/timeline-1-smile.jpg", occurred_at: iso(now - 6 * H), created_by: PARTNER },
      { kind: "feeding", title: "Bottle", details: "Amount: 60 ml", occurred_at: iso(now - 26 * H), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 3.4 kg", occurred_at: iso(now - 30 * 86400000), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 4.1 kg", occurred_at: iso(now - 10 * 86400000), created_by: ME },
      { kind: "growth", title: "Weight", details: "Measurement: 4.6 kg", occurred_at: iso(now - 1 * 86400000), created_by: ME },
      { kind: "sleep", title: "Night sleep", details: "Duration: 5+ hours", occurred_at: iso(now - 20 * H), created_by: PARTNER },
      { kind: "health", title: "Temperature", details: "Health detail: 37.9°C", occurred_at: iso(now - 30 * H), created_by: ME }
    ].map(a => ({ id: id(), family_id: "fam1", baby_id: "baby1", in_progress: false, ended_at: null, created_at: a.occurred_at, ...a })),
    tasks: [
      { title: "Vitamin D drops", description: "400 IU once daily", due_at: iso(now - 1 * H), completed_at: null },
      { title: "Book 10-week check-up", description: "", due_at: iso(now + 48 * H), completed_at: null },
      { title: "Buy diapers", description: "", due_at: null, completed_at: iso(now - 30 * H) }
    ].map(t => ({ id: id(), family_id: "fam1", baby_id: "baby1", created_by: ME, created_at: iso(now), repeat_hours: null, category: "task", ...t })),
    illnesses: [],
    documents: [{ id: id(), family_id: "fam1", baby_id: "baby1", doctor_name: "Dr. Mehta", visit_date: new Date(now - 5 * 86400000).toISOString().slice(0, 10), notes: "Healthy weight gain. Continue vitamin D.", file_path: "fam1/baby1/rx.pdf", created_at: iso(now) }]
  };
  // Birth status (migration 20261204300000, proven by tests/db/test_care_profile.py): every child row carries
  // birth_status ('expected' | 'born' | null = no parent's word). Seeded children are born unless opts.birthStatus says
  // otherwise (null, 'expected', or "omit" for a row copied before the column existed).
  const phoneDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  db.babies.forEach((k, i) => { if (!("birth_status" in k)) { k.birth_status = "born"; k.arrival_confirmed_by = null; k.arrival_confirmed_at = null; } });
  if (opts.birthStatus !== undefined) { const k = db.babies[0]; if (opts.birthStatus === "omit") { delete k.birth_status; delete k.arrival_confirmed_by; delete k.arrival_confirmed_at; } else k.birth_status = opts.birthStatus; }
  if (opts.babyCreatedAt) db.babies[0].created_at = opts.babyCreatedAt;
  // like the trigger babies_birth_guard: an insert without a status gets 'expected' for a date ahead, otherwise 'born'
  const birthOnInsert = r => { if (r.birth_status === undefined) r.birth_status = r.date_of_birth > phoneDay() ? "expected" : "born";   // an older app: its only date is the date of birth
    r.arrival_confirmed_by = r.birth_status === "born" ? ME : null; r.arrival_confirmed_at = r.birth_status === "born" ? iso(Date.now()) : null; };
  // Same rules as the database trigger public.sync_growth_record (Phase 3).
  function syncGrowth(a) {
    db.growth_records = db.growth_records.filter(g => g.source_activity_id !== a.id);
    const t = String(a.data?.measure || a.title || "").toLowerCase(), d = String(a.details || "");
    let m, v, u, measure;
    if (a.kind === "growth" && (m = d.match(/Measurement:\s*(\d+(?:\.\d+)?)\s*(kg|g|cm|mm)?/i))) {
      v = Number(m[1]); u = (m[2] || "").toLowerCase();
      if (t.startsWith("weight")) { if (u === "g" || (!u && v > 100)) v /= 1000; measure = "weight"; u = "kg"; }
      else if (/^(length|height|head)/.test(t)) { if (u === "mm") v /= 10; measure = t.startsWith("head") ? "head" : t.startsWith("height") ? "height" : "length"; u = "cm"; }
    } else if (a.kind === "health" && t.startsWith("temperature") && (m = d.match(/(\d+(?:\.\d+)?)\s*°?\s*([CF])?/i))) {
      v = Number(m[1]); if ((m[2] || "").toUpperCase() === "F" || (!m[2] && v > 50)) v = (v - 32) * 5 / 9;
      if (v >= 30 && v <= 45) { measure = "temperature"; u = "c"; v = Math.round(v * 10) / 10; }
    }
    if (measure) db.growth_records.push({ id: id(), family_id: a.family_id, baby_id: a.baby_id, measure, value: v, unit: u, measured_at: a.occurred_at, source_activity_id: a.id });
  }
  window.__syncGrowth = syncGrowth;
  // Same rules as the Phase 4 triggers: food entries → baby_foods, "Milestone" memories → baby_milestones.
  const nk = f => String(f || "").trim().toLowerCase().replace(/\s+/g, " ");
  function refreshFoods(babyId) {
    const agg = {};
    db.activities.filter(a => a.baby_id === babyId && a.kind === "food" && !a.in_progress).sort((a, b) => new Date(a.occurred_at) - new Date(b.occurred_at)).forEach(a => {
      const list = Array.isArray(a.data?.foods) ? a.data.foods : String((a.details || "").match(/Foods:\s*([^·]+)/i)?.[1] || "").split(",");
      const rx = a.data?.reaction || (a.details || "").match(/Reaction:\s*([^·]+?)\s*(?:·|$)/i)?.[1], lk = a.data?.liked || (a.details || "").match(/Liked:\s*([^·]+?)\s*(?:·|$)/i)?.[1];
      [...new Set(list.map(x => x.trim()).filter(Boolean))].forEach(f => { const k = nk(f), g = agg[k] = agg[k] || { food: f, first: a.occurred_at, n: 0 };
        g.last = a.occurred_at; g.n++; if (lk) g.liked = lk; if (rx && rx.toLowerCase() !== "none") { g.reaction = rx; g.reaction_at = a.occurred_at; } });
    });
    Object.entries(agg).forEach(([k, g]) => {
      let row = db.baby_foods.find(f => f.baby_id === babyId && f.food_key === k);
      if (!row) { row = { id: id(), family_id: "fam1", baby_id: babyId, food: g.food, food_key: k, allergy: false, notes: null, created_at: iso(Date.now()) }; db.baby_foods.push(row); }
      Object.assign(row, { first_tried_at: g.first, last_tried_at: g.last, times: g.n, liked: g.liked || null, reaction: g.reaction || null, reaction_at: g.reaction_at || null });
    });
    db.baby_foods.filter(f => f.baby_id === babyId && !agg[f.food_key]).forEach(f => Object.assign(f, { times: 0, first_tried_at: null, last_tried_at: null, liked: null, reaction: null, reaction_at: null }));
    db.baby_foods = db.baby_foods.filter(f => !(f.baby_id === babyId && f.times === 0 && !f.allergy && !f.notes));
  }
  function syncMemoryMilestone(a, deleted) {
    db.baby_milestones = db.baby_milestones.filter(m => !(m.milestone_key === "memory:" + a.id && (deleted || !(a.kind === "note" && a.title === "Milestone"))));
    if (deleted || a.kind !== "note" || a.title !== "Milestone" || a.data?.milestone_key) return;
    const title = String(a.details || "").replace(/\s*·?\s*Photo:\s*\S+/g, "").trim() || "Milestone";
    const ex = db.baby_milestones.find(m => m.milestone_key === "memory:" + a.id), at = new Date(new Date(a.occurred_at).getTime() + 330 * 60000).toISOString().slice(0, 10);
    if (ex) Object.assign(ex, { title, achieved_on: at });
    else db.baby_milestones.push({ id: id(), family_id: a.family_id, baby_id: a.baby_id, milestone_key: "memory:" + a.id, domain: "other", title, achieved_on: at, note: null, photo_path: (a.details || "").match(/Photo:\s*(\S+)/)?.[1] || null, memory_id: a.id, created_at: iso(Date.now()) });
  }
  // Column defaults from the Phase 3 migration.
  const TABLE_DEFAULTS = {
    vaccinations: () => ({ status: "scheduled", given_on: null, place: null, batch_no: null, notes: null, certificate_path: null, source_task_id: null }),
    appointments: () => ({ status: "scheduled", doctor_name: null, place: null, notes: null, document_id: null }),
    medications: () => ({ kind: "medicine", dose: null, repeat_hours: null, start_on: new Date().toISOString().slice(0, 10), end_on: null, active: true, notes: null, illness_id: null }),
    medical_profiles: () => ({ blood_group: null, allergies: [], conditions: [], updated_at: iso(Date.now()) }),
    baby_milestones: () => ({ domain: "other", note: null, photo_path: null, memory_id: null }),
    baby_words: () => ({ first_said_on: new Date().toISOString().slice(0, 10), note: null })
  };
  if (opts.noTimers) db.activities.forEach(a => { delete a.in_progress; delete a.ended_at; });
  db.activities.forEach(a => { syncGrowth(a); syncMemoryMilestone(a); });
  [...new Set(db.activities.filter(a => a.kind === "food").map(a => a.baby_id))].forEach(refreshFoods);
  window.__db = db; window.__log = [];

  /* ---------- Medicine Safety Integrity (supabase/migrations/20261204200000_medicine_safety_integrity.sql) ----------
     The same function signatures, results and refusal codes as the SQL, mirrored line by line (tests/db/test_medicine_dose.py
     proves the real SQL; this lets the browser suite drive the app's side). Every medicine write for a child runs under one
     per-child lock (a promise chain here, pg_advisory_xact_lock there), so two caregivers are serialised.
     Tests: window.__oldServer = true (or opts.oldServer) is the server BEFORE this migration (the new functions are
     missing, no direct-write guards; the older dose functions behave as they did). window.__serverAs(user, name, args) is
     another caregiver's call on the same database (e.g. "user-partner"). window.__medLatency (ms) holds each call inside
     the lock, to race two calls. */
  const oldServer = () => !!(opts.oldServer || window.__oldServer);
  // window.__oldServer = "prod" is the REAL production server today (main d8b09db, migrations up to 20261128110000):
  // none of the dose functions (no record_medicine_entry, record_medicine_dose, record_unscheduled_dose,
  // correct_medicine_dose, update_medicine_course) and no medicine triggers; a direct insert is simply saved.
  const prodServer = () => (opts.oldServer || window.__oldServer) === "prod";
  const PROD_MISSING_FNS = ["record_medicine_dose", "record_unscheduled_dose", "correct_medicine_dose", "update_medicine_course"];
  const NEW_MED_FNS = ["record_medicine_entry", "amend_medicine_entry", "resolve_medicine_conflict", "medicine_dose_check"];
  const medNorm = p => { const s = String(p ?? "").replace(/\s+/g, " ").trim().toLowerCase(); return s || null; };
  // MSA-06: the status is read case- and space-insensitively (medicine_status_word); a record without a recognisable
  // status counts as an administration (only Skipped doesn't)
  const medWord = p => { const s = String(p ?? "").replace(/\s+/g, " ").trim(); return { given: "Given", skipped: "Skipped", "as needed": "As needed" }[s.toLowerCase()] || s || null; };
  const medStatus = a => medWord(a?.data?.status) || medWord((String(a?.details || "").toLowerCase().match(/^\s*medicine status:\s*(given|skipped|as\s+needed)/) || [])[1]) || null;
  const medIsAdmin = a => String(a?.data?.prn ?? "") === "true" || medStatus(a) !== "Skipped";
  const medIsPrn = a => String(a?.data?.prn ?? "") === "true" || medStatus(a) === "As needed";
  const medErr = (code, message, hint, details) => ({ code, message, ...(hint ? { hint: "kangaboo:" + hint } : {}), ...(details ? { details: JSON.stringify(details) } : {}) });
  class MedErr extends Error { constructor(e) { super(e.message); this.err = e; } }
  const raise = (code, message, hint, details) => { throw new MedErr(medErr(code, message, hint, details)); };
  const memberOf = user => db.family_members.find(m => m.user_id === user);
  const canSeeChild = (user, baby) => { const m = memberOf(user); if (!m || !db.babies.some(b => b.id === baby)) return false;
    return m.all_children !== false || db.member_child_access.some(r => r.user_id === user && r.baby_id === baby); };
  const canLogChild = (user, baby) => canSeeChild(user, baby) && memberOf(user).role !== "viewer";
  const canManageChild = (user, baby) => canSeeChild(user, baby) && ["owner", "parent"].includes(memberOf(user).role);
  const tms = x => new Date(x).getTime();
  const medLocks = {};
  const withChildLock = (baby, fn) => { const prev = medLocks[baby] || Promise.resolve(); let out;
    const run = prev.then(async () => { if (window.__medLatency) await new Promise(r => setTimeout(r, window.__medLatency)); return fn(); });
    medLocks[baby] = run.then(() => null, () => null); out = run; return out; };
  const pushAct = row => { const r = { in_progress: false, ended_at: null, created_at: iso(Date.now()), ...row }; db.activities.push(r); return r; };
  const strip = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  const nextTaskRow = (t, nextDue, createdAt) => ({ id: id(), family_id: t.family_id, baby_id: t.baby_id, title: t.title, description: t.description, due_at: iso(nextDue), repeat_hours: t.repeat_hours,
    category: "medicine", repeat_until: t.repeat_until ?? null, medication_id: t.medication_id ?? null, assigned_to: t.assigned_to ?? null, completed_at: null, completed_by: null, skipped_at: null, created_at: createdAt, created_by: ME });

  function medicineDoseCheck(user, baby, medId, title, at0, taskId = null, exclude = null, prn = false, uncertain = false) {
    if (user && !canLogChild(user, baby)) raise("42501", "Not allowed", "not_allowed");   // MSA-09: viewers can't read it
    const at = tms(at0 || Date.now());
    const t = taskId ? db.tasks.find(x => x.id === taskId && x.baby_id === baby) || null : null;
    let m = medId ? db.medications.find(x => x.id === medId && x.baby_id === baby) || null : t?.medication_id ? db.medications.find(x => x.id === t.medication_id && x.baby_id === baby) || null : null;
    const nm = medNorm(title ?? t?.title);
    if (!m && nm) m = db.medications.filter(x => x.baby_id === baby && medNorm(x.name) === nm)
      .sort((a, b) => ((b.active !== false) - (a.active !== false)) || String(b.created_at || "").localeCompare(String(a.created_at || "")))[0] || null;
    const names = [nm, medNorm(t?.title), medNorm(m?.name)].filter(Boolean), meds = [medId, t?.medication_id, m?.id].filter(Boolean);
    let planH = null, planSrc = null, planRef = null;
    if (m?.repeat_hours != null) { planH = m.repeat_hours; planSrc = "course"; planRef = m.id; }
    else if (t?.repeat_hours != null) { planH = t.repeat_hours; planSrc = "schedule"; planRef = t.id; }
    else if (names.length || meds.length) {
      const x = db.tasks.filter(x => x.baby_id === baby && x.category === "medicine" && x.repeat_hours != null && (names.includes(medNorm(x.title)) || (x.medication_id && meds.includes(x.medication_id))))
        .sort((a, b) => ((!b.completed_at) - (!a.completed_at)) || (b.due_at ? tms(b.due_at) : -Infinity) - (a.due_at ? tms(a.due_at) : -Infinity))[0];
      if (x) { planH = x.repeat_hours; planSrc = "schedule"; planRef = x.id; }
    }
    const iv = planH != null ? planH * 3600000 : null, scan = Math.max(86400000, iv || 0);
    const same = a => names.includes(medNorm(a.title)) || (a.data?.medication_id && meds.includes(a.data.medication_id));
    const openConflicts = (names.length || meds.length) ? db.activities.filter(a => a.baby_id === baby && a.kind === "medicine" && a.id !== exclude && (a.data?.reconcile || "") === "needed" && same(a)).length : 0;
    const strict = !!prn || !!uncertain || openConflicts > 0;
    // MSA-02: a scheduled dose at or after its own time is judged against the plan's own scheduled times
    const slotAt = t && t.due_at && iv != null && at >= tms(t.due_at) ? tms(t.due_at) : null;
    const rows = db.activities.filter(a => a.baby_id === baby && a.kind === "medicine" && a.id !== exclude && medIsAdmin(a) && same(a) && tms(a.occurred_at) > at - scan && tms(a.occurred_at) < at + scan)
      .map(a => { const o = tms(a.occurred_at), p = medIsPrn(a), sc = /^\d{4}-\d\d-\d\d/.test(String(a.data?.scheduled_for || "")) ? tms(a.data.scheduled_for) : null;
        const slot = slotAt != null && !p && sc != null && sc <= slotAt - iv && o <= sc + 3600000 && o < at;
        return { a, o, dist: Math.abs(o - at) / 1000, prn: p, st: medStatus(a), expected: iv != null && !p && (o <= at - iv || slot), inPlan: iv != null && o > at - iv && o < at + iv && !slot }; });
    const asks = r => r.dist < 86400 && (strict || !r.expected || r.dist < 3600);
    const recent = rows.filter(r => r.dist < 86400).sort((x, y) => y.o - x.o).map(r => ({ activity_id: r.a.id, at: r.a.occurred_at, by: r.a.created_by, status: r.st, prn: r.prn, scheduled: !!(r.a.data && "dose_task_id" in r.a.data), expected_by_plan: r.expected, reconcile: r.a.data?.reconcile ?? null }));
    const unexpected = rows.filter(asks).length, planHits = rows.filter(r => r.inPlan).length, dup = rows.filter(r => r.dist < 3600).length;
    const before = rows.filter(r => r.o <= at).map(r => r.o), lastBefore = before.length ? iso(Math.max(...before)) : null;
    const nr = rows.filter(r => asks(r) || r.inPlan).sort((x, y) => x.dist - y.dist)[0];
    const nearest = nr ? { activity_id: nr.a.id, at: nr.a.occurred_at, by: nr.a.created_by, status: nr.st } : null;
    const earlyMin = t && !t.completed_at && t.due_at && tms(t.due_at) - at > 3600000 ? Math.ceil((tms(t.due_at) - at) / 60000) : null;
    const reasons = [];
    if (unexpected > 0) reasons.push("recent_administration");
    if (planHits > 0) reasons.push("before_plan_time");
    if (earlyMin != null) reasons.push("before_scheduled_time");
    if (dup > 0) reasons.push("duplicate_dose");
    if (openConflicts > 0) reasons.push("unresolved_conflict");
    if (uncertain) reasons.push("uncertain_sync");
    return { needs_confirm: reasons.length > 0, reasons, window_hours: 24, recent, recent_count: recent.length, nearest, duplicate_count: dup, open_conflicts: openConflicts, uncertain: !!uncertain,
      medicine: { medication_id: m?.id ?? null, name: m?.name ?? t?.title ?? String(title || "").trim(), matched_by: "medication_id or exact name (no ingredient matching)" },
      plan: planH != null ? { source: planSrc, id: planRef, repeat_hours: planH, label: "before the time set in this child's plan", matches_label: "matches the time set in this child's plan",
        last_given_at: lastBefore, plan_time_at: lastBefore ? iso(tms(lastBefore) + iv) : null, before_plan_time: planHits > 0 } : null,
      scheduled: t ? { task_id: t.id, due_at: t.due_at ?? null, early_minutes: earlyMin } : null };
  }
  // record_medicine_dose (6 args): installed phones' call; same check, lock and authorisation
  function recordMedicineDose(user, a) {
    if (!["Given", "Skipped"].includes(a.p_status)) raise("22023", "Unknown dose status " + a.p_status);
    if (!a.p_client_id) raise("22023", "A client id is required");
    if (tms(a.p_occurred_at || Date.now()) > Date.now() + 600000) raise("22023", "A dose can't be recorded in the future", "time_in_future");   // MSA-06
    let prior = db.activities.find(x => x.id === a.p_client_id);
    if (prior) return { result: "already_recorded", activity_id: prior.id, status: prior.data?.status ?? null, recorded_by: prior.created_by, recorded_at: prior.occurred_at };
    const t = db.tasks.find(x => x.id === a.p_task_id);
    if (!t) raise("P0002", "Dose not found", "dose_missing");
    if (t.category !== "medicine") raise("22023", "Not a medicine dose");
    if (!canLogChild(user, t.baby_id)) raise("42501", "Not allowed", "not_allowed");
    const at = a.p_occurred_at || iso(Date.now());
    if (t.completed_at && t.skipped_at && a.p_status === "Given") {   // MSA-03: kept as a conflicting report, never dropped
      const r = recordMedicineEntry(user, { p_client_id: a.p_client_id, p_baby_id: t.baby_id, p_status: "Given", p_occurred_at: at, p_task_id: t.id, p_note: a.p_note, p_confirm: !!a.p_confirm });
      if (r.result === "needs_confirm") raise("P0001", "This medicine was already recorded for this child", "dose_too_soon", { recorded_at: r.check.nearest?.at ?? null, recorded_by: r.check.nearest?.by ?? null, activity_id: r.check.nearest?.activity_id ?? null, due_at: t.due_at ?? null, check: r.check });
      return { ...r, result: "recorded", conflict_recorded: r.result === "conflict_recorded" };
    }
    if (t.completed_at) {
      prior = db.activities.find(x => x.kind === "medicine" && x.baby_id === t.baby_id && x.data?.dose_task_id === t.id);
      return { result: "already_done", status: t.skipped_at ? "Skipped" : "Given", recorded_by: prior?.created_by ?? t.completed_by ?? null, recorded_at: prior?.occurred_at ?? t.completed_at, activity_id: prior?.id ?? null };
    }
    let chk = null, extra = {};
    if (a.p_status === "Given") {
      chk = medicineDoseCheck(null, t.baby_id, t.medication_id || null, t.title, at, t.id, null);
      if (chk.needs_confirm) {
        if (!a.p_confirm) {
          if (chk.reasons.some(r => ["recent_administration", "before_plan_time", "duplicate_dose", "unresolved_conflict", "uncertain_sync"].includes(r)))
            raise("P0001", "This medicine was already recorded for this child", "dose_too_soon", { recorded_at: chk.nearest?.at ?? null, recorded_by: chk.nearest?.by ?? null, activity_id: chk.nearest?.activity_id ?? null, due_at: t.due_at ?? null, check: chk });
          raise("P0001", "This dose is not due for more than an hour", "dose_early", { due_at: t.due_at ?? null, check: chk });
        }
        extra = strip({ confirmed_anyway: true, confirmed_by: user, repeat_of: chk.nearest?.activity_id, early_minutes: chk.scheduled?.early_minutes, check_reasons: chk.reasons });
      }
    }
    const now = iso(Date.now());
    const details = ["Medicine status: " + a.p_status, a.p_note || null, Object.keys(extra).length ? "Confirmed by the person who recorded it" : null].filter(Boolean).join(" · ");
    pushAct({ id: a.p_client_id, family_id: t.family_id, baby_id: t.baby_id, kind: "medicine", title: t.title, details, occurred_at: at, created_by: user, created_at: now,
      data: { ...strip({ status: a.p_status, dose_task_id: t.id, medication_id: t.medication_id, scheduled_for: t.due_at }), ...extra } });
    t.completed_at = now; t.completed_by = user; t.skipped_at = a.p_status === "Skipped" ? now : null;
    let nextId = null, nextDue = null;
    if (t.repeat_hours != null) {
      const step = t.repeat_hours * 3600000; let n = tms(t.due_at || Date.now()) + step;
      if (n <= Date.now()) n += step * (Math.floor((Date.now() - n) / step) + 1);
      if (!t.repeat_until || n <= tms(t.repeat_until)) { const r = nextTaskRow(t, n, now); db.tasks.push(r); nextId = r.id; nextDue = r.due_at; }
    }
    return { result: "recorded", activity_id: a.p_client_id, status: a.p_status, next_task_id: nextId, next_due_at: nextDue, confirmed_anyway: Object.keys(extra).length > 0, check: chk };
  }
  // record_medicine_entry: the one call for every path
  function recordMedicineEntry(user, a) {
    const at = a.p_occurred_at || iso(Date.now());
    if (!a.p_client_id || !a.p_baby_id) raise("22023", "A client id and a child are required", "bad_request");
    const st = { Given: "Given", "As needed": "Given", Skipped: "Skipped" }[a.p_status];
    if (!st) raise("22023", "Unknown dose status " + a.p_status, "bad_request");
    const prn = a.p_status === "As needed", offline = !!a.p_offline, confirm = !!a.p_confirm;
    if (tms(at) > Date.now() + 600000) raise("22023", "A dose can't be recorded in the future", "time_in_future");
    let prior = db.activities.find(x => x.id === a.p_client_id);
    const again = p => ({ result: "already_recorded", activity_id: p.id, status: p.data?.status ?? null, recorded_by: p.created_by, recorded_at: p.occurred_at, baby_id: p.baby_id });
    if (prior) { if (!canSeeChild(user, prior.baby_id)) raise("23505", "This client id is already used", "bad_request"); return again(prior); }
    if (!canLogChild(user, a.p_baby_id)) raise("42501", "Not allowed", "not_allowed");
    let t = null, m = null;
    if (a.p_task_id) {
      t = db.tasks.find(x => x.id === a.p_task_id) || null;
      if (!t || !canSeeChild(user, t.baby_id) || t.category !== "medicine") raise("P0002", "Dose not found", "dose_missing");
      if (t.baby_id !== a.p_baby_id) raise("P0001", "This dose belongs to another child", "child_mismatch");
    }
    if (a.p_medication_id) {
      m = db.medications.find(x => x.id === a.p_medication_id) || null;
      if (!m || !canSeeChild(user, m.baby_id)) raise("P0002", "Medicine not found", "medicine_missing");
      if (m.baby_id !== a.p_baby_id) raise("P0001", "This medicine belongs to another child", "child_mismatch");
    } else if (t?.medication_id) m = db.medications.find(x => x.id === t.medication_id && x.baby_id === a.p_baby_id) || null;
    if (t && a.p_medication_id && (t.medication_id || null) !== a.p_medication_id) raise("P0001", "This dose is not part of that medicine", "medicine_mismatch");
    const vName = t?.title ?? m?.name ?? (String(a.p_title ?? "").trim() || null);
    if (!vName) raise("22023", "A medicine name is required", "bad_request");
    if (a.p_title != null && (t || m) && medNorm(a.p_title) !== medNorm(vName)) raise("P0001", "The medicine name does not match its plan", "medicine_mismatch");
    const fam = db.babies.find(b => b.id === a.p_baby_id)?.family_id;
    // (the per-child lock is held by the caller) access re-checked after the lock
    if (!canLogChild(user, a.p_baby_id)) raise("42501", "Not allowed", "not_allowed");
    prior = db.activities.find(x => x.id === a.p_client_id); if (prior) return again(prior);
    if (t && t.completed_at && !(st === "Given" && (offline || t.skipped_at))) {
      prior = db.activities.find(x => x.kind === "medicine" && x.baby_id === t.baby_id && x.data?.dose_task_id === t.id);
      return { result: "already_done", status: t.skipped_at ? "Skipped" : "Given", recorded_by: prior?.created_by ?? t.completed_by ?? null, recorded_at: prior?.occurred_at ?? t.completed_at, activity_id: prior?.id ?? null };
    }
    let chk = null, needs = false, conflict = false, conflictIds = [];
    if (st === "Given") {
      chk = medicineDoseCheck(null, a.p_baby_id, m?.id ?? t?.medication_id ?? null, vName, at, t?.id ?? null, null, prn, offline || !!a.p_uncertain);
      needs = chk.needs_confirm;
      if (needs && !offline && !confirm) return { result: "needs_confirm", check: chk, task_id: t?.id ?? null, medication_id: m?.id ?? null };
      conflict = offline && chk.reasons.some(r => ["recent_administration", "before_plan_time", "duplicate_dose", "unresolved_conflict"].includes(r));
      if (conflict) { conflictIds = chk.recent.map(x => x.activity_id); if (chk.nearest?.activity_id && !conflictIds.includes(chk.nearest.activity_id)) conflictIds.push(chk.nearest.activity_id); }
    }
    const now = iso(Date.now());
    if (t) {
      if (t.completed_at) {
        prior = db.activities.find(x => x.kind === "medicine" && x.baby_id === t.baby_id && x.data?.dose_task_id === t.id);
        if (prior && !conflictIds.includes(prior.id)) conflictIds.push(prior.id);
        pushAct({ id: a.p_client_id, family_id: t.family_id, baby_id: t.baby_id, kind: "medicine", title: t.title, created_by: user, created_at: now, occurred_at: at,
          details: ["Medicine status: Given", a.p_note || null, offline ? "Recorded offline after another record: check with the family" : "Recorded as given after it was marked skipped: check with the family"].filter(Boolean).join(" · "),
          data: strip({ status: "Given", prn: prn ? true : null, medication_id: t.medication_id, reported_for_task_id: t.id, reported_offline: offline ? true : null, reconcile: "needed", conflict_with: conflictIds,
            check_reasons: offline ? chk?.reasons : [...(chk?.reasons || []), "marked_skipped"], confirmed_anyway: needs && !offline ? true : null, confirmed_by: needs && !offline ? user : null }) });
        return { result: "conflict_recorded", activity_id: a.p_client_id, conflict_with: conflictIds, check: chk,
          skipped_by: t.skipped_at ? prior?.created_by ?? null : null, skipped_at: t.skipped_at ? prior?.occurred_at ?? t.skipped_at : null };
      }
      const r = recordMedicineDose(user, { p_task_id: t.id, p_status: st, p_client_id: a.p_client_id, p_occurred_at: at, p_note: a.p_note, p_confirm: needs });
      if (conflict || prn || offline) {
        const rec = db.activities.find(x => x.id === a.p_client_id);
        if (rec) {
          const d = { ...rec.data }; if (offline) { delete d.confirmed_anyway; delete d.confirmed_by; }
          rec.data = { ...d, ...strip({ prn: prn ? true : null, reported_offline: offline ? true : null, reconcile: conflict ? "needed" : null, conflict_with: conflict ? conflictIds : null }) };
          rec.details = conflict ? rec.details.replace("Confirmed by the person who recorded it", "Recorded offline after another record: check with the family")
            : offline ? rec.details.replace("Confirmed by the person who recorded it", "Recorded offline") : rec.details;
        }
      }
      return { ...r, result: conflict ? "conflict_recorded" : r.result, check: chk, conflict_with: conflict ? conflictIds : null };
    }
    if (st === "Skipped") {
      pushAct({ id: a.p_client_id, family_id: fam, baby_id: a.p_baby_id, kind: "medicine", title: vName, created_by: user, created_at: now, occurred_at: at,
        details: ["Medicine status: Skipped", a.p_note || null].filter(Boolean).join(" · "), data: strip({ status: "Skipped", medication_id: m?.id }) });
      return { result: "recorded", activity_id: a.p_client_id, status: "Skipped" };
    }
    const cov = db.tasks.filter(x => x.baby_id === a.p_baby_id && x.category === "medicine" && !x.completed_at && x.due_at && tms(x.due_at) <= tms(at) + 3600000
      && ((m && x.medication_id === m.id) || (!x.medication_id && medNorm(x.title) === medNorm(vName)))).sort((x, y) => tms(x.due_at) - tms(y.due_at))[0] || null;
    const d = strip({ status: "Given", prn: prn ? true : null, medication_id: m?.id, extra: a.p_extra ? true : null, dose_task_id: cov?.id, scheduled_for: cov?.due_at,
      confirmed_anyway: needs && !offline ? true : null, confirmed_by: needs && !offline ? user : null, repeat_of: needs || a.p_extra ? chk?.nearest?.activity_id : null,
      check_reasons: needs ? chk.reasons : null, reported_offline: offline ? true : null, reconcile: conflict ? "needed" : null, conflict_with: conflict ? conflictIds : null });
    const details = ["Medicine status: Given", a.p_note || m?.dose || null, prn ? "As needed" : null, a.p_extra ? "Extra dose" : null,
      needs && !offline ? "Confirmed by the person who recorded it" : null, conflict ? "Recorded offline after another record: check with the family" : null].filter(Boolean).join(" · ");
    pushAct({ id: a.p_client_id, family_id: fam, baby_id: a.p_baby_id, kind: "medicine", title: vName, details, occurred_at: at, created_by: user, created_at: now, data: d });
    let nextId = null, nextDue = null;
    if (cov) {
      cov.completed_at = now; cov.completed_by = user; cov.skipped_at = null;
      if (cov.repeat_hours != null) {
        const step = cov.repeat_hours * 3600000; let n = tms(cov.due_at) + step;
        if (n <= Date.now()) n += step * (Math.floor((Date.now() - n) / step) + 1);
        if (!cov.repeat_until || n <= tms(cov.repeat_until)) { const r = nextTaskRow(cov, n, now); db.tasks.push(r); nextId = r.id; nextDue = r.due_at; }
      }
    } else if (a.p_medication_id && m.repeat_hours != null && m.active !== false && !db.tasks.some(x => x.medication_id === m.id && !x.completed_at)) {
      const n = tms(at) + m.repeat_hours * 3600000, until = a.p_until || (m.end_on ? new Date(m.end_on + "T00:00:00Z").getTime() + 86400000 : null);
      if (!until || n < tms(until)) { const r = { ...nextTaskRow({ family_id: m.family_id, baby_id: m.baby_id, title: m.name, description: m.dose || "", repeat_hours: m.repeat_hours, medication_id: m.id }, n, now), repeat_until: until ? iso(tms(until)) : null }; db.tasks.push(r); nextId = r.id; nextDue = r.due_at; }
    }
    return { result: conflict ? "conflict_recorded" : "recorded", activity_id: a.p_client_id, status: "Given", prn, next_task_id: nextId, next_due_at: nextDue,
      covered_task_id: cov?.id ?? null, covered_due_at: cov?.due_at ?? null, confirmed_anyway: needs && !offline, conflict_with: conflict ? conflictIds : null, check: chk };
  }
  function recordUnscheduledDose(user, a) {
    if (!a.p_client_id) raise("22023", "A client id is required");
    const prior = db.activities.find(x => x.id === a.p_client_id);
    if (prior) return { result: "already_recorded", activity_id: prior.id, recorded_by: prior.created_by, recorded_at: prior.occurred_at };
    const m = db.medications.find(x => x.id === a.p_medication_id);
    if (!m) raise("P0002", "Medicine not found", "medicine_missing");
    if (!canLogChild(user, m.baby_id)) raise("42501", "Not allowed", "not_allowed");
    const r = recordMedicineEntry(user, { p_client_id: a.p_client_id, p_baby_id: m.baby_id, p_status: "Given", p_occurred_at: a.p_occurred_at, p_medication_id: m.id, p_confirm: !!a.p_confirm_extra, p_extra: !!a.p_confirm_extra, p_until: a.p_until });
    if (r.result === "needs_confirm") return { result: "recent", activity_id: r.check.nearest?.activity_id ?? null, recorded_by: r.check.nearest?.by ?? null, recorded_at: r.check.nearest?.at ?? null, check: r.check };
    return r;
  }
  function amendMedicineEntry(user, a) {
    let rec = db.activities.find(x => x.id === a.p_activity_id);
    if (!rec || !canSeeChild(user, rec.baby_id)) raise("P0002", "Record not found", "record_missing");
    if (rec.kind !== "medicine") raise("22023", "Not a medicine record", "bad_request");
    if (!canLogChild(user, rec.baby_id)) raise("42501", "Not allowed", "not_allowed");
    const st = { Given: "Given", "As needed": "Given", Skipped: "Skipped" }[a.p_status];
    if (!st) raise("22023", "Unknown dose status " + a.p_status, "bad_request");
    const wasPrn = String(rec.data?.prn ?? "") === "true", prn = a.p_status === "As needed" || (st === "Given" && wasPrn);
    const newAt = a.p_occurred_at || rec.occurred_at;
    if (tms(newAt) > Date.now() + 600000) raise("22023", "A dose can't be recorded in the future", "time_in_future");
    const was = medIsAdmin(rec) ? "Given" : (medStatus(rec) || "Skipped");
    if (was === st && tms(newAt) === tms(rec.occurred_at) && (prn === (wasPrn || medStatus(rec) === "As needed") || st !== "Given")) return { result: "unchanged", activity_id: rec.id };
    let chk = null, needs = false;
    if (st === "Given" && (was !== "Given" || tms(newAt) !== tms(rec.occurred_at))) {
      chk = medicineDoseCheck(null, rec.baby_id, rec.data?.medication_id || null, rec.title, newAt, rec.data?.dose_task_id || null, rec.id, prn, false);
      needs = chk.needs_confirm;
      if (needs && !a.p_confirm) return { result: "needs_confirm", activity_id: rec.id, check: chk };
    }
    const old = JSON.parse(JSON.stringify(rec));
    const d0 = { ...(rec.data || {}) }; delete d0.status; delete d0.prn;
    let d = { ...d0, ...strip({ status: st, prn: prn ? true : null }), amended: [...(rec.data?.amended || []), strip({ from_status: was, from_occurred_at: rec.occurred_at, by: user, at: iso(Date.now()),
      reason: String(a.p_reason ?? "").trim() || null, confirmed_anyway: needs ? true : null, check_reasons: needs ? chk.reasons : null })] };
    if (needs) d = { ...d, ...strip({ confirmed_anyway: true, confirmed_by: user, repeat_of: chk.nearest?.activity_id }) };
    if ((rec.data?.reconcile || "") === "needed") d = { ...d, reconcile: "resolved", resolution: "amended", reconciled_by: user, reconciled_at: iso(Date.now()) };   // MSA-07
    let det = /^Medicine status: (Given|Skipped|As needed)/.test(rec.details || "") ? rec.details.replace(/^Medicine status: (Given|Skipped|As needed)/, "Medicine status: " + st) : ["Medicine status: " + st, rec.details || null].filter(Boolean).join(" · ");
    det = [det, "Changed later (was " + was + ")", needs ? "Confirmed by the person who recorded it" : null].filter(Boolean).join(" · ");
    Object.assign(rec, { details: det, occurred_at: newAt, data: d });
    db.dose_record_corrections.push({ id: id(), family_id: old.family_id, baby_id: old.baby_id, removed_record: { ...old, changed_to: JSON.parse(JSON.stringify(rec)) }, dose_task_id: old.data?.dose_task_id ?? null,
      reason: "amended" + (String(a.p_reason ?? "").trim() ? ": " + String(a.p_reason).trim() : ""), created_at: iso(Date.now()) });
    if (old.data && "dose_task_id" in old.data) { const tt = db.tasks.find(x => x.id === old.data.dose_task_id && x.baby_id === old.baby_id && x.completed_at); if (tt) tt.skipped_at = st === "Skipped" ? (tt.skipped_at || iso(Date.now())) : null; }
    return { result: "amended", activity_id: rec.id, status: st, occurred_at: newAt, confirmed_anyway: needs, check: chk };
  }
  function correctMedicineDose(user, a) {
    let rec = db.activities.find(x => x.id === a.p_activity_id);
    if (!rec) raise("P0002", "Record not found");
    if (!canLogChild(user, rec.baby_id)) raise("42501", "Not allowed");
    if (rec.kind !== "medicine") raise("22023", "Not a medicine record");
    let t = null, nxt = null;
    if (rec.data && "dose_task_id" in rec.data) {
      t = db.tasks.find(x => x.id === rec.data.dose_task_id && x.baby_id === rec.baby_id && x.family_id === rec.family_id) || null;
      nxt = t && db.tasks.find(n => n.baby_id === rec.baby_id && n.category === "medicine" && !n.completed_at && String(n.title).toLowerCase() === String(t.title).toLowerCase() && n.created_at === rec.created_at && n.id !== t.id) || null;
    }
    db.dose_record_corrections.push({ id: id(), family_id: rec.family_id, baby_id: rec.baby_id, removed_record: JSON.parse(JSON.stringify(rec)), dose_task_id: t?.id ?? null, removed_next_task_id: nxt?.id ?? null, reason: String(a.p_reason ?? "").trim() || null, created_at: iso(Date.now()) });
    if (nxt) db.tasks.splice(db.tasks.indexOf(nxt), 1);
    if (t) { t.completed_at = null; t.skipped_at = null; t.completed_by = null; }
    db.activities.splice(db.activities.indexOf(rec), 1);
    db.growth_records = db.growth_records.filter(g => g.source_activity_id !== rec.id);
    return { result: "corrected", dose_task_id: t?.id ?? null, removed_next_task_id: nxt?.id ?? null };
  }
  function resolveMedicineConflict(user, a) {
    // (runs under the per-child lock: the record is read and access checked here, i.e. after the lock, MSA-07)
    const rec = db.activities.find(x => x.id === a.p_activity_id);
    if (!rec || !canSeeChild(user, rec.baby_id)) raise("P0002", "Record not found", "record_missing");
    if (!canLogChild(user, rec.baby_id)) raise("42501", "Not allowed", "not_allowed");
    if (rec.kind !== "medicine" || (rec.data?.reconcile || "") !== "needed") raise("22023", "Nothing to reconcile on this record", "nothing_to_reconcile");
    if (a.p_resolution === "same_dose") return { ...correctMedicineDose(user, { p_activity_id: rec.id, p_reason: "Same dose recorded twice (reconciled)" }), result: "reconciled", resolution: "same_dose" };
    if (a.p_resolution === "separate_doses") {
      const old = JSON.parse(JSON.stringify(rec));
      rec.data = { ...rec.data, reconcile: "resolved", resolution: "separate_doses", reconciled_by: user, reconciled_at: iso(Date.now()) };
      db.dose_record_corrections.push({ id: id(), family_id: rec.family_id, baby_id: rec.baby_id, removed_record: { ...old, changed_to: JSON.parse(JSON.stringify(rec)) }, dose_task_id: null, reason: "reconciled: separate doses", created_at: iso(Date.now()) });
      return { result: "reconciled", resolution: "separate_doses", activity_id: rec.id };
    }
    raise("22023", "Unknown resolution " + a.p_resolution, "bad_request");
  }
  function updateMedicineCourse(user, a) {
    if (!String(a.p_name ?? "").trim()) raise("22023", "A medicine name is required");
    if (a.p_repeat_hours != null && (a.p_repeat_hours < 1 || a.p_repeat_hours > 24 * 31)) raise("22023", "Unknown frequency");
    const m = db.medications.find(x => x.id === a.p_medication_id);
    if (!m) raise("P0002", "Medicine not found", "medicine_missing");
    if (!canManageChild(user, m.baby_id)) raise("42501", "Only a parent of this child can change a medicine plan");
    const wasActive = m.active !== false;
    Object.assign(m, { name: String(a.p_name).trim(), dose: String(a.p_dose ?? "").trim() || null, kind: a.p_kind || m.kind, repeat_hours: a.p_repeat_hours ?? null, notes: String(a.p_notes ?? "").trim() || null, end_on: a.p_ongoing ? null : a.p_end_on || m.end_on || null });
    const lastGiven = db.activities.filter(x => x.baby_id === m.baby_id && x.kind === "medicine" && (x.data?.medication_id === m.id || medNorm(x.title) === medNorm(m.name)) && medIsAdmin(x)).map(x => tms(x.occurred_at)).sort((p, q2) => q2 - p)[0] ?? null;
    let moved = 0, removed = 0, added = null;
    for (const t of db.tasks.filter(x => x.medication_id === m.id && !x.completed_at)) {
      const until = a.p_ongoing ? null : a.p_end_on ? (a.p_until ?? null) : (t.repeat_until ?? null);
      let due = t.due_at;
      if (a.p_repeat_hours != null && a.p_repeat_hours !== t.repeat_hours && lastGiven != null) due = iso(lastGiven + a.p_repeat_hours * 3600000);
      if (until && due && tms(due) > tms(until)) { db.tasks.splice(db.tasks.indexOf(t), 1); removed++; }
      else { Object.assign(t, { title: String(a.p_name).trim(), description: String(a.p_dose ?? "").trim() || "", repeat_hours: a.p_repeat_hours ?? null, repeat_until: until, due_at: due }); moved++; }
    }
    if ((a.p_end_on || a.p_ongoing) && a.p_repeat_hours != null && wasActive && !db.tasks.some(x => x.medication_id === m.id && !x.completed_at)) {
      const step = a.p_repeat_hours * 3600000, done = db.tasks.filter(x => x.medication_id === m.id && x.completed_at && x.due_at).map(x => tms(x.due_at));
      const base = done.length ? Math.max(...done) : lastGiven;
      if (base != null) { let n = base + step; if (n <= Date.now()) n += step * (Math.floor((Date.now() - n) / step) + 1);
        if (a.p_ongoing || !a.p_until || n <= tms(a.p_until)) { const r = { ...nextTaskRow({ family_id: m.family_id, baby_id: m.baby_id, title: String(a.p_name).trim(), description: String(a.p_dose ?? "").trim() || "", repeat_hours: a.p_repeat_hours, medication_id: m.id, repeat_until: a.p_ongoing ? null : a.p_until ?? null }, n, iso(Date.now())) }; db.tasks.push(r); added = r.id; } }
    }
    return { result: "updated", open_doses_changed: moved, open_doses_removed: removed, dose_added: added };
  }
  const MED_FNS = { medicine_dose_check: (u, a) => medicineDoseCheck(u, a.p_baby, a.p_medication_id ?? null, a.p_title ?? null, a.p_at, a.p_task_id ?? null, a.p_exclude ?? null, !!a.p_prn, !!a.p_uncertain),
    record_medicine_entry: recordMedicineEntry, record_medicine_dose: recordMedicineDose, record_unscheduled_dose: recordUnscheduledDose, amend_medicine_entry: amendMedicineEntry,
    resolve_medicine_conflict: resolveMedicineConflict, correct_medicine_dose: correctMedicineDose, update_medicine_course: updateMedicineCourse };
  // the child whose lock a call takes (the SQL takes it after reading the same rows)
  const lockChild = (name, a) => name === "record_medicine_entry" ? a.p_baby_id : name === "record_medicine_dose" ? db.tasks.find(x => x.id === a.p_task_id)?.baby_id
    : name === "record_unscheduled_dose" || name === "update_medicine_course" ? db.medications.find(x => x.id === a.p_medication_id)?.baby_id
    : ["amend_medicine_entry", "resolve_medicine_conflict", "correct_medicine_dose"].includes(name) ? db.activities.find(x => x.id === a.p_activity_id)?.baby_id : null;
  async function medCall(user, name, args) {
    window.__medCalls = (window.__medCalls || []).concat([[user, name, JSON.parse(JSON.stringify(args || {}))]]);
    const run = () => { try { const data = MED_FNS[name](user, args || {}); return { data: data === undefined ? null : JSON.parse(JSON.stringify(data)), error: null }; }
      catch (e) { if (e instanceof MedErr) return { data: null, error: e.err }; throw e; } };
    if (name === "medicine_dose_check") return run();
    const kid = lockChild(name, args || {});
    return kid ? withChildLock(kid, run) : run();
  }
  window.__serverAs = (user, name, args) => medCall(user, name, args);
  // Direct API writes of medicine records, dose tasks and plans (the triggers of the migration). Returns an error or null.
  const MED_LOCKED = ["dose_task_id", "medication_id", "scheduled_for", "extra", "prn", "confirmed_anyway", "confirmed_by", "repeat_of", "early_minutes", "possible_repeat", "check_reasons", "reported_offline", "reported_for_task_id", "reconcile", "conflict_with", "resolution", "reconciled_by", "reconciled_at", "amended", "reported_direct", "reported_occurred_at", "written_direct"];
  const MED_MARKERS = MED_LOCKED.filter(k => !["dose_task_id", "medication_id", "extra", "prn"].includes(k));
  function guardMedicineInsert(p) {   // mutates p like the BEFORE INSERT trigger; returns { error } or { hold } or {}
    if (p.kind !== "medicine" || oldServer() || !canLogChild(ME, p.baby_id)) return {};
    p.data = { ...(p.data || {}) };
    if ("dose_task_id" in p.data) return { error: medErr("P0001", "A scheduled dose is recorded with record_medicine_entry or record_medicine_dose, not written directly", "medicine_use_dose_function") };
    MED_MARKERS.forEach(k => delete p.data[k]);
    const med = p.data.medication_id;
    if (med && !db.medications.some(x => x.id === med && x.baby_id === p.baby_id)) return { error: medErr("P0001", "This medicine belongs to another child", "child_mismatch") };
    if (/Scheduled:/.test(p.details || "")) {
      const kept = db.activities.find(x => x.baby_id === p.baby_id && x.kind === "medicine" && String(x.title).toLowerCase() === String(p.title).toLowerCase() && x.details === p.details && x.id !== p.id && tms(x.occurred_at) > tms(p.occurred_at || Date.now()) - 12 * 3600000);
      if (kept) { db.medicine_duplicates_held.push({ id: id(), family_id: p.family_id, baby_id: p.baby_id, kept_activity_id: kept.id, row_data: p, reason: "same scheduled dose recorded again (older app version)" }); return { hold: true }; }
    }
    // MSA-06: a time more than 10 minutes ahead is capped at the server's time (the phone's time kept), marked for the family
    let why = [];
    if (p.occurred_at && tms(p.occurred_at) > Date.now() + 600000) { p.data.reported_occurred_at = p.occurred_at; p.occurred_at = iso(Date.now()); why.push("time_in_future"); }
    if (medIsAdmin(p)) {
      const chk = medicineDoseCheck(null, p.baby_id, med || null, p.title, p.occurred_at || iso(Date.now()), null, p.id || null, medStatus(p) === "As needed" || String(p.data.prn ?? "") === "true", false);
      // MSA-01: never refused (the live app's outbox deletes a refused row): kept as a factual report, marked for the family
      if (chk.needs_confirm) {
        why = [...why, ...chk.reasons];
        const ids = chk.recent.map(x => x.activity_id); if (chk.nearest?.activity_id && !ids.includes(chk.nearest.activity_id)) ids.push(chk.nearest.activity_id);
        p.data.conflict_with = ids;
      }
      if (medStatus(p) === "As needed") p.data.prn = true;
    }
    if (why.length) { Object.assign(p.data, { reconcile: "needed", check_reasons: why, reported_direct: true }); p.details = [p.details || null, "Recorded by an app that could not ask first: check with the family"].filter(Boolean).join(" · "); }
    p.data.written_direct = true;   // the server-only marker of a direct medicine write (the retirement signal)
    // migration 20261205100000: in 'retired' mode (window.__legacyMedicineMode = "retired"; default "accept") a direct
    // write is still kept, with the phone's time, and marked for the parents to review (never refused)
    if (window.__legacyMedicineMode === "retired") {
      if (p.data.reconcile === "needed") p.data.check_reasons = [...p.data.check_reasons, "legacy_app_after_retirement"];
      else { Object.assign(p.data, { reconcile: "needed", check_reasons: ["legacy_app_after_retirement"], reported_direct: true }); p.details = [p.details || null, "Recorded by an older app version: check with the family"].filter(Boolean).join(" · "); }
    }
    return {};
  }
  function guardMedicineUpdate(old, patch) {   // the BEFORE UPDATE trigger on activities: returns { error } or { row } (the row to write)
    const n = { ...old, ...patch };
    if (old.kind !== "medicine" && n.kind !== "medicine") return { row: n };
    if (oldServer() || !canLogChild(ME, n.baby_id)) return { row: n };
    if (old.kind !== n.kind) return { error: medErr("P0001", "A medicine record stays a medicine record", "medicine_kind_locked") };
    if (old.baby_id !== n.baby_id || old.family_id !== n.family_id) return { error: medErr("P0001", "A medicine record stays with its child", "child_mismatch") };
    if (medNorm(old.title) !== medNorm(n.title)) return { error: medErr("P0001", "The medicine of a record can't be changed; remove the record and record the right medicine", "medicine_identity_locked") };
    n.data = { ...(n.data || {}) }; const od = old.data || {};
    for (const k of MED_LOCKED) {
      if (k in od) { if (k in n.data && JSON.stringify(n.data[k]) !== JSON.stringify(od[k])) return { error: medErr("P0001", `The dose, course and audit details of a medicine record can't be changed (${k})`, "medicine_identity_locked") }; if (!(k in n.data)) n.data[k] = od[k]; }
      else if (k in n.data) return { error: medErr("P0001", `The dose, course and audit details of a medicine record are set by the server (${k})`, "medicine_identity_locked") };
    }
    if (medStatus(n) !== medStatus(old) || medIsAdmin(n) !== medIsAdmin(old) || (medIsAdmin(n) && tms(n.occurred_at) !== tms(old.occurred_at)))
      return { error: medErr("P0001", "Whether or when a medicine was given is changed with amend_medicine_entry (it checks it like a new dose)", "medicine_use_amend") };
    return { row: n };
  }
  function guardPlanTask(old, patch, del) {   // tasks: BEFORE UPDATE OR DELETE
    if (oldServer()) return null;
    if (del) {
      if (old.category === "medicine" && old.medication_id && !old.completed_at && db.medications.some(m => m.id === old.medication_id && m.active !== false) && db.babies.some(b => b.id === old.baby_id))
        return medErr("P0001", "This dose belongs to a medicine plan: change or stop the plan in Health", "course_task_locked");
      return null;
    }
    const n = { ...old, ...patch };
    if (old.category === "medicine" || n.category === "medicine") {
      if (old.category !== n.category) return medErr("P0001", "A medicine dose stays a medicine dose", "medicine_kind_locked");
      if (old.baby_id !== n.baby_id || old.family_id !== n.family_id) return medErr("P0001", "A medicine dose stays with its child", "child_mismatch");
      if (old.completed_at && !n.completed_at && db.activities.some(a => a.baby_id === old.baby_id && a.kind === "medicine" && a.data?.dose_task_id === old.id))
        return medErr("P0001", "This dose has a record: remove the record to reopen the dose", "medicine_use_correction");
    }
    if ((n.medication_id ?? null) !== (old.medication_id ?? null) && !(n.medication_id == null && !db.medications.some(m => m.id === old.medication_id)))
      return medErr("P0001", "A dose's medicine plan can't be changed directly", "course_task_locked");
    if (old.medication_id && db.medications.some(m => m.id === old.medication_id)
      && ((n.repeat_hours ?? null) !== (old.repeat_hours ?? null) || (n.repeat_until ?? null) !== (old.repeat_until ?? null) || medNorm(n.title) !== medNorm(old.title)))
      return medErr("P0001", "This dose belongs to a medicine plan: change its frequency or end in Health (update_medicine_course)", "course_task_locked");
    return null;
  }
  function guardPlanChange(old, patch) {   // medications: BEFORE UPDATE
    if (oldServer()) return null;
    const n = { ...old, ...patch };
    if (old.baby_id !== n.baby_id || old.family_id !== n.family_id) return medErr("P0001", "A medicine plan stays with its child", "child_mismatch");
    if (medNorm(n.name) !== medNorm(old.name) || (n.repeat_hours ?? null) !== (old.repeat_hours ?? null)) return medErr("P0001", "A medicine plan's name or frequency changes with update_medicine_course (it moves its doses too)", "course_use_update_function");
    return null;
  }


  function q(table) {
    const f = []; let op = "select", payload = null, ord = null, lim = null, single = false, wantRows = false;
    const b = {
      select() { if (op !== "select") wantRows = true; return b; },
      insert(p) { op = "insert"; payload = Array.isArray(p) ? p : [p]; return b; },
      upsert(p, o = {}) { op = "upsert"; payload = Array.isArray(p) ? p : [p]; b._conflict = (o.onConflict || "user_id").split(","); b._ignore = !!o.ignoreDuplicates; return b; },
      update(p) { op = "update"; payload = p; return b; },
      delete() { op = "delete"; return b; },
      neq(c, v) { f.push(r => r[c] !== v); return b; },
      eq(c, v) { f.push(r => r[c] === v); if (opts.noTimers && c === "in_progress") b._err = { message: "column activities.in_progress does not exist" }; return b; },
      gte(c, v) { f.push(r => r[c] >= v); return b; }, lt(c, v) { f.push(r => r[c] < v); return b; },
      gt(c, v) { f.push(r => r[c] > v); return b; }, lte(c, v) { f.push(r => r[c] <= v); return b; },
      in(c, v) { f.push(r => v.includes(r[c])); return b; }, is(c, v) { f.push(r => (r[c] ?? null) === v); return b; },
      ilike(c, p) { const re = new RegExp("^" + p.replace(/[[\]]/g, "\\$&").replace(/%/g, ".*") + "$", "i"); f.push(r => re.test(r[c] || "")); return b; },
      order(c, o = {}) { ord = [c, o.ascending !== false]; return b; }, limit(n) { lim = n; return b; }, range(a, z) { b._range = [a, z]; return b; },
      single() { single = true; return b; },
      _now() { b._quiet = true; const r = run(); if (r.error) throw r.error; return r; },   // the fake's own server functions read tables directly (not a request, not logged)
      // __q counts requests asked; __answered counts answers delivered (tests check what a screen showed before any answer)
      then(res, rej) { const d = opts.latency || 0; window.__q = (window.__q || 0) + 1; return (d ? new Promise(r => setTimeout(r, d)) : Promise.resolve()).then(() => run()).then(v => { window.__answered = (window.__answered || 0) + 1; return v; }).then(res, rej); }
    };
    function run() {
      if (!b._quiet) window.__log.push(op + " " + table);
      // No connection (the browser is offline): every request fails the way a real one does.
      if (navigator.onLine === false) return { data: null, error: { message: "TypeError: Failed to fetch" } };
      if (b._err) return { data: null, error: b._err };
      // Optional server trouble (tests set these): a gateway error page (not the database's JSON), or an expired sign-in.
      if (window.__serverError && op !== "select") return { data: null, error: { message: "<html><body>502 Bad Gateway</body></html>" }, status: window.__serverError };
      if (window.__authExpired && op !== "select") return { data: null, error: { code: "PGRST301", message: "JWT expired" }, status: 401 };
      if ((window.__failTables || []).includes(table)) return { data: null, error: { code: "42501", message: "permission denied for table " + table }, status: 403 };
      if (!db[table]) return { data: null, error: { code: "42P01", message: `relation "public.${table}" does not exist` } };
      const rows = db[table]; let out;
      // Per-child access, like RLS (can_see_child_in / can_log_for_child): a member limited to some children (opts.myKids)
      // reads only those children and cannot add, change or remove anything for another child.
      const myAcc = db.family_members.find(m => m.user_id === ME), limited = opts.myKids && myAcc && myAcc.all_children === false ? new Set(db.member_child_access.filter(r => r.user_id === ME).map(r => r.baby_id)) : null;
      const childCol = table === "babies" ? "id" : "baby_id", seesRow = r => !limited || !(childCol in r) || r[childCol] == null || limited.has(r[childCol]);
      if (limited && ["insert", "upsert"].includes(op) && payload.some(p => p[childCol] != null && !limited.has(p[childCol]))) return { data: null, error: { code: "42501", message: "new row violates row-level security policy for table \"" + table + "\"" }, status: 403 };
      if (limited) f.push(seesRow);
      if (op === "upsert") {
        out = [];
        payload.forEach(p => {
          const ex = rows.find(r => b._conflict.every(c => r[c] === p[c] && p[c] != null));
          if (ex) { if (!b._ignore) { Object.assign(ex, p); out.push(ex); } }
          else { const r = { id: id(), created_at: iso(Date.now()), created_by: ME, ...(table === "tasks" ? { repeat_hours: null, category: "task", completed_at: null, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null } : {}), ...p }; rows.push(r); out.push(r); }
        });
      } else if (op === "insert") {
        if (payload.some(p => p.id && rows.some(r => r.id === p.id))) { const dupId = payload.find(p => p.id && rows.some(r => r.id === p.id)).id; return { data: null, error: { code: "23505", message: `duplicate key value violates unique constraint "${table}_pkey"`, details: `Key (id)=(${dupId}) already exists.` } }; }
        if (opts.offline || window.__offline) return { data: null, error: { message: "TypeError: Failed to fetch" } };
        if (opts.noTimers && payload.some(p => "in_progress" in p)) return { data: null, error: { message: "Could not find the 'in_progress' column of 'activities' in the schema cache" } };
        // Like the trigger guard_one_running_timer (migration 20261130130000): a second running sleep/feeding timer for a
        // child isn't added; it goes to activity_duplicates_held and the insert "succeeds" with no row.
        if (table === "activities" && (opts.timerGuard || window.__timerGuard)) payload = payload.filter(p => {
          const kept = p.in_progress && ["sleep", "feeding"].includes(p.kind) && rows.find(r => r.baby_id === p.baby_id && r.kind === p.kind && r.in_progress && r.id !== p.id);
          if (kept) db.activity_duplicates_held.push({ id: id(), family_id: p.family_id, baby_id: p.baby_id, kept_activity_id: kept.id, row_data: p, reason: "a " + p.kind + " timer was already running for this child", held_by: ME, held_at: iso(Date.now()) });
          return !kept;
        });
        // the medicine-record trigger (guard_medicine_activity_write): checked, refused, or held, like the database
        if (table === "activities") {
          payload = payload.map(p => JSON.parse(JSON.stringify(p)));
          for (const p of payload) { const g = guardMedicineInsert(p); if (g.error) return { data: null, error: g.error }; if (g.hold) p.__held = true; }
          payload = payload.filter(p => !p.__held);
        }
        out = payload.map(p => ({ id: id(), created_at: iso(Date.now()), created_by: ME, ...(table === "activities" ? { in_progress: false, ended_at: null, data: {} } : {}), ...(table === "tasks" ? { repeat_hours: null, category: "task", completed_at: null, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null } : {}), ...(table === "illnesses" ? { was_sick: true, medicines: [], ended_on: null, source: "manual", document_id: null } : {}), ...(table === "documents" ? { doctor_name: null, notes: null } : {}), ...(TABLE_DEFAULTS[table] ? TABLE_DEFAULTS[table]() : {}), ...p })); rows.push(...out);
        if (table === "babies") out.forEach(birthOnInsert);
      } else {
        if (op === "update" && table === "babies" && ["birth_status", "arrival_confirmed_by", "arrival_confirmed_at"].some(k => k in payload))
          return { data: null, error: { code: "42501", message: "The arrival is confirmed by a parent with confirm_arrival", hint: "kangaboo:arrival_via_function" } };
        out = rows.filter(r => f.every(fn => fn(r)));
        // the medicine triggers (records, dose tasks, plans): one refused row refuses the whole statement
        const guarded = new Map();
        if (op === "update" && table === "activities") for (const r of out) { const g = guardMedicineUpdate(r, payload); if (g.error) return { data: null, error: g.error }; guarded.set(r, g.row); }
        if (op === "update" && table === "tasks") for (const r of out) { const e = guardPlanTask(r, payload, false); if (e) return { data: null, error: e }; }
        if (op === "delete" && table === "tasks") for (const r of out) { const e = guardPlanTask(r, null, true); if (e) return { data: null, error: e }; }
        if (op === "update" && table === "medications") for (const r of out) { const e = guardPlanChange(r, payload); if (e) return { data: null, error: e }; }
        if (op === "update") out.forEach(r => { const wasDone = !!r.completed_at; Object.assign(r, guarded.get(r) || payload);
          // like the database trigger: who ticked a task off (cleared when unticked)
          if (table === "tasks" && "completed_at" in payload) r.completed_by = payload.completed_at ? (wasDone ? r.completed_by : ME) : null; });
        if (op === "delete") { if (opts.rlsBlocksDelete && table !== "activities") out = []; out.forEach(r => rows.splice(rows.indexOf(r), 1)); }
        if (op === "select" && table === "family_members") out = out.map(r => ({ ...r, families: db.families.find(x => x.id === r.family_id) }));
        if (ord) out = out.slice().sort((a, c) => { const x = a[ord[0]] ?? "\uffff", y = c[ord[0]] ?? "\uffff"; return (x < y ? -1 : x > y ? 1 : 0) * (ord[1] ? 1 : -1); });
        if (lim) out = out.slice(0, lim);
        if (b._range) out = out.slice(b._range[0], b._range[1] + 1);
      }
      if (table === "activities") {
        if (op === "delete") db.growth_records = db.growth_records.filter(g => !out.some(o => o.id === g.source_activity_id)); else out.forEach(syncGrowth);
        if (op === "delete") db.album_items = db.album_items.filter(i => !out.some(o => o.id === i.activity_id));
        if (op !== "select") { out.forEach(a => syncMemoryMilestone(a, op === "delete")); [...new Set(out.map(a => a.baby_id))].forEach(refreshFoods); }
      }
      if (table === "albums" && op === "delete") db.album_items = db.album_items.filter(i => !out.some(o => o.id === i.album_id));
      if (["baby_words", "baby_milestones"].includes(table) && (op === "insert" || op === "upsert")) {
        const keyOf = r => table === "baby_words" ? nk(r.word) : r.milestone_key;
        const clash = out.find(r => rows.filter(x => x.baby_id === r.baby_id && keyOf(x) === keyOf(r)).length > 1);
        if (clash) { const i = rows.indexOf(clash); rows.splice(i, 1); return { data: null, error: { message: "duplicate key value violates unique constraint" } }; }
      }
      out = JSON.parse(JSON.stringify(out));
      return { data: single ? out[0] ?? null : out, error: null };
    }
    return b;
  }
  // A signed-in parent who already agreed to the current privacy notice and allowed AI features (tests can change it).
  const sess = { user: { id: ME, email: "me@example.com", user_metadata: opts.noConsent ? {} : { privacy_consent_version: opts.consentVersion || "2026-11-30", guardian_confirmed: true, ...(opts.aiConsent === undefined ? { ai_consent: true } : opts.aiConsent === null ? {} : { ai_consent: opts.aiConsent }) } } };
  window.supabase = { __mock: true, createClient: () => ({
    from: q,
    rpc: async (name, args = {}) => {
      window.__log.push("rpc " + name);
      if (navigator.onLine === false) return { data: null, error: { message: "TypeError: Failed to fetch" } };
      if (name === "generate_reminders") {
        if (opts.engineAdds && !window.__engineAdded) { window.__engineAdded = true; db.notifications.push({ id: id(), user_id: ME, family_id: "fam1", baby_id: "baby1", key: "feeding:soon:" + ((db.activities.filter(a => a.kind === "feeding").sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0] || {}).id || "x"), kind: "feeding", title: "🍼 Feed due soon", body: "Aarav · due at 3:00 PM", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null, created_at: iso(Date.now()) }); }
        return { data: 0, error: null };
      }
      if (name === "regenerate_invite_code") { db.families[0].invite_code = "NEWCODE123"; db.families[0].invite_expires_at = iso(Date.now() + 7 * 86400000); return { data: "NEWCODE123", error: null }; }
      if (name === "join_family") {   // invite code (case-insensitive) → this parent joins fam1
        if (String(args.p_invite_code || "").toUpperCase() !== String(db.families[0].invite_code).toUpperCase()) return { data: null, error: { message: "Invalid or expired invite code" } };
        if (!db.family_members.some(m => m.user_id === ME)) db.family_members.push({ family_id: "fam1", user_id: ME, role: "parent" }, ...(db.family_members.some(m => m.user_id === PARTNER) ? [] : [{ family_id: "fam1", user_id: PARTNER, role: "parent" }]));
        return { data: "fam1", error: null };
      }
      // Medicine dose safety: same rules as supabase/migrations/20261129100000_medicine_dose_safety.sql
      // (tests/db/test_medicine_dose.py proves the real SQL; this lets the browser suite drive the app's side).
      if (window.__doseFnMissing && /^record_(medicine_dose|unscheduled_dose|medicine_entry)$/.test(name)) return { data: null, error: { code: "PGRST202", message: "Could not find the function public." + name } };
      if (window.__doseError && /^record_(medicine_dose|unscheduled_dose|medicine_entry)$/.test(name)) return { data: null, error: window.__doseError };   // tests: any other server answer
      // The server BEFORE the Medicine Safety Integrity migration has none of its new functions (window.__oldServer)
      if (NEW_MED_FNS.includes(name) && oldServer()) return { data: null, error: { code: "PGRST202", message: "Could not find the function public." + name + " in the schema cache" } };
      // real production today (window.__oldServer = "prod"): not even the Release 1 dose functions
      if (PROD_MISSING_FNS.includes(name) && prodServer()) { window.__prodMissing = (window.__prodMissing || 0) + 1; return { data: null, error: { code: "PGRST202", message: "Could not find the function public." + name + " in the schema cache" } }; }
      if (name === "update_medicine_course" && window.__courseFnMissing) return { data: null, error: { code: "PGRST202", message: "Could not find the function public.update_medicine_course" } };
      if (MED_FNS[name] && !oldServer()) {
        if (/^record_/.test(name)) window.__doseCalls = (window.__doseCalls || 0) + 1;
        if (name === "update_medicine_course") window.__courseEdits = (window.__courseEdits || 0) + 1;
        return medCall(ME, name, args);
      }
      if (name === "record_medicine_dose" || name === "record_unscheduled_dose") {
        window.__doseCalls = (window.__doseCalls || 0) + 1;
        const prior = db.activities.find(a => a.id === args.p_client_id);
        if (prior) return { data: { result: "already_recorded", activity_id: prior.id, recorded_by: prior.created_by, recorded_at: prior.occurred_at }, error: null };
        const at = args.p_occurred_at || iso(Date.now()), base = { created_by: ME, created_at: iso(Date.now()), in_progress: false, ended_at: null };
        if (name === "record_medicine_dose") {
          const t = db.tasks.find(x => x.id === args.p_task_id);
          if (!t) return { data: null, error: { code: "P0002", message: "Dose not found", hint: "kangaboo:dose_missing" } };
          if (!t.completed_at && args.p_status === "Given" && !args.p_confirm) {
            const win = Math.max((t.repeat_hours || 0) * 3600000, 30 * 60000);
            const rec = db.activities.filter(a => a.baby_id === t.baby_id && a.kind === "medicine" && (a.title.toLowerCase() === t.title.toLowerCase() || (t.medication_id && a.data?.medication_id === t.medication_id)) && /Given/.test(a.details || "") && Math.abs(new Date(a.occurred_at) - new Date(at)) < win)[0];
            if (rec) return { data: null, error: { code: "P0001", message: "This medicine was already recorded as given within its interval", hint: "kangaboo:dose_too_soon", details: JSON.stringify({ recorded_at: rec.occurred_at, recorded_by: rec.created_by, activity_id: rec.id, due_at: t.due_at }) } };
            if (t.due_at && new Date(t.due_at) - new Date(at) > 3600000) return { data: null, error: { code: "P0001", message: "This dose is not due for more than an hour", hint: "kangaboo:dose_early", details: JSON.stringify({ due_at: t.due_at }) } };
          }
          if (t.completed_at) { const a = db.activities.find(x => x.data?.dose_task_id === t.id); return { data: { result: "already_done", status: t.skipped_at ? "Skipped" : "Given", recorded_by: a?.created_by || t.completed_by, recorded_at: a?.occurred_at || t.completed_at }, error: null }; }
          db.activities.push({ ...base, id: args.p_client_id, family_id: t.family_id, baby_id: t.baby_id, kind: "medicine", title: t.title, details: ["Medicine status: " + args.p_status, args.p_note].filter(Boolean).join(" · "), occurred_at: at, data: { status: args.p_status, dose_task_id: t.id, medication_id: t.medication_id } });
          const now = iso(Date.now()); t.completed_at = now; t.completed_by = ME; if (args.p_status === "Skipped") t.skipped_at = now;
          let nextId = null, nextDue = null;
          if (t.repeat_hours) {
            const step = t.repeat_hours * 3600000; let n = new Date(t.due_at || Date.now()).getTime() + step; while (n <= Date.now()) n += step;
            if (!t.repeat_until || n <= new Date(t.repeat_until).getTime()) { nextId = id(); nextDue = iso(n); db.tasks.push({ ...t, id: nextId, due_at: nextDue, completed_at: null, completed_by: null, skipped_at: null, created_at: now }); }
          }
          return { data: { result: "recorded", activity_id: args.p_client_id, status: args.p_status, next_task_id: nextId, next_due_at: nextDue }, error: null };
        }
        const m = db.medications.find(x => x.id === args.p_medication_id);
        if (!m) return { data: null, error: { code: "P0002", message: "Medicine not found", hint: "kangaboo:medicine_missing" } };
        if (!args.p_confirm_extra) {
          const recent = db.activities.filter(a => a.baby_id === m.baby_id && a.kind === "medicine" && (a.title.toLowerCase() === m.name.toLowerCase() || a.data?.medication_id === m.id) && /Given/.test(a.details || "") && Math.abs(new Date(at) - new Date(a.occurred_at)) < Math.max((m.repeat_hours || 0) * 3600000, 30 * 60000)).sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0];
          if (recent) return { data: { result: "recent", activity_id: recent.id, recorded_by: recent.created_by, recorded_at: recent.occurred_at }, error: null };
        }
        const cov = db.tasks.filter(t => t.medication_id === m.id && !t.completed_at && t.due_at && new Date(t.due_at) - new Date(at) <= 3600000).sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
        db.activities.push({ ...base, id: args.p_client_id, family_id: m.family_id, baby_id: m.baby_id, kind: "medicine", title: m.name, details: ["Medicine status: Given", m.dose, args.p_confirm_extra ? "Extra dose" : ""].filter(Boolean).join(" · "), occurred_at: at, data: { status: "Given", medication_id: m.id, ...(args.p_confirm_extra ? { extra: true } : {}), ...(cov ? { dose_task_id: cov.id } : {}) } });
        let nextId = null, nextDue = null;
        if (cov) {
          cov.completed_at = iso(Date.now()); cov.completed_by = ME;
          if (cov.repeat_hours) { const step = cov.repeat_hours * 3600000; let n = new Date(cov.due_at).getTime() + step; while (n <= Date.now()) n += step;
            if (!cov.repeat_until || n <= new Date(cov.repeat_until).getTime()) { nextId = id(); nextDue = iso(n); db.tasks.push({ ...cov, id: nextId, due_at: nextDue, completed_at: null, completed_by: null, skipped_at: null, created_at: iso(Date.now()) }); } }
        } else if (m.repeat_hours && m.active && !db.tasks.some(t => t.medication_id === m.id && !t.completed_at)) {
          const n = new Date(at).getTime() + m.repeat_hours * 3600000, until = args.p_until ? new Date(args.p_until).getTime() : null;
          if (!until || n < until) { nextId = id(); nextDue = iso(n); db.tasks.push({ id: nextId, family_id: m.family_id, baby_id: m.baby_id, title: m.name, description: m.dose || "", due_at: nextDue, repeat_hours: m.repeat_hours, category: "medicine", medication_id: m.id, ...(args.p_until ? { repeat_until: args.p_until } : {}), completed_at: null, created_at: iso(Date.now()), created_by: ME }); }
        }
        return { data: { result: "recorded", activity_id: args.p_client_id, next_task_id: nextId, next_due_at: nextDue }, error: null };
      }
      // Roles (supabase/migrations/20261130100000_roles_and_child_access.sql; tests/db/test_roles_access.py proves the real rules)
      const myRole = () => (db.family_members.find(m => m.user_id === ME) || {}).role;
      if (name === "create_invite") {
        if (!["owner", "parent"].includes(myRole())) return { data: null, error: { message: "Only the owner or a parent can invite" } };
        if (args.p_role === "parent" && myRole() !== "owner") return { data: null, error: { message: "Only the owner can invite another parent" } };
        const code = "INV" + String(db.family_invites.length + 1).padStart(7, "0");
        db.family_invites.push({ code, family_id: args.p_family, role: args.p_role, all_children: !args.p_child_ids, child_ids: args.p_child_ids || [], health_access: args.p_role === "parent" || !!args.p_health, expires_at: iso(Date.now() + 7 * 86400000) });
        return { data: code, error: null };
      }
      if (name === "set_member_access") {
        if (myRole() !== "owner") return { data: null, error: { message: "Only the owner can change roles and access" } };
        const m = db.family_members.find(x => x.user_id === args.p_user); Object.assign(m, { role: args.p_role, all_children: !args.p_child_ids, health_access: args.p_role === "parent" || !!args.p_health });
        db.member_child_access = db.member_child_access.filter(r => r.user_id !== args.p_user).concat((args.p_child_ids || []).map(b => ({ family_id: "fam1", user_id: args.p_user, baby_id: b })));
        return { data: null, error: null };
      }
      if (name === "offer_ownership") { if (myRole() !== "owner") return { data: null, error: { message: "Only the owner can transfer ownership" } }; db.families[0].pending_owner = args.p_to; return { data: null, error: null }; }
      if (name === "accept_ownership") {
        if (db.families[0].pending_owner !== ME) return { data: null, error: { message: "There is no ownership offer for you in this family" } };
        db.family_members.forEach(m => { if (m.role === "owner") m.role = "parent"; if (m.user_id === ME) m.role = "owner"; }); db.families[0].pending_owner = null; return { data: null, error: null };
      }
      // A medicine course edit moves its open dose (migration 20261203110000; tests/db/test_medicine_dose.py proves the SQL)
      if (name === "update_medicine_course") {
        window.__courseEdits = (window.__courseEdits || 0) + 1;
        if (!["owner", "parent"].includes(myRole())) return { data: null, error: { code: "42501", message: "Only a parent of this child can change a medicine plan" } };
        const m = db.medications.find(x => x.id === args.p_medication_id); if (!m) return { data: null, error: { code: "P0002", message: "Medicine not found", hint: "kangaboo:medicine_missing" } };
        Object.assign(m, { name: args.p_name, dose: args.p_dose, kind: args.p_kind || m.kind, repeat_hours: args.p_repeat_hours, notes: args.p_notes, ...(args.p_end_on ? { end_on: args.p_end_on } : {}) });
        const last = db.activities.filter(a => a.kind === "medicine" && (a.data?.medication_id === m.id || a.title.toLowerCase() === m.name.toLowerCase()) && /Given/.test(a.details || "")).map(a => a.occurred_at).sort().pop();
        for (const t of db.tasks.filter(x => x.medication_id === m.id && !x.completed_at)) {
          const until = args.p_end_on ? args.p_until : t.repeat_until;
          let due = t.due_at; if (args.p_repeat_hours && args.p_repeat_hours !== t.repeat_hours && last) due = iso(new Date(last).getTime() + args.p_repeat_hours * 3600000);
          if (until && due && new Date(due) > new Date(until)) db.tasks.splice(db.tasks.indexOf(t), 1);
          else Object.assign(t, { title: args.p_name, description: args.p_dose || "", repeat_hours: args.p_repeat_hours, repeat_until: until, due_at: due });
        }
        return { data: { result: "updated" }, error: null };
      }
      if (name === "correct_medicine_dose") {   // same rules as the migration; the real SQL is proven in tests/db/test_medicine_dose.py
        const a = db.activities.find(x => x.id === args.p_activity_id); if (!a) return { data: null, error: { message: "Record not found" } };
        const t = db.tasks.find(x => x.id === a.data?.dose_task_id);
        const nxt = t && db.tasks.find(x => x.id !== t.id && !x.completed_at && x.title === t.title && x.baby_id === a.baby_id && x.created_at >= a.created_at);
        if (nxt) db.tasks.splice(db.tasks.indexOf(nxt), 1);
        if (t) { t.completed_at = null; t.skipped_at = null; }
        db.dose_record_corrections.push({ removed_record: a, dose_task_id: t?.id, reason: args.p_reason ?? null }); db.activities.splice(db.activities.indexOf(a), 1);
        return { data: { result: "corrected" }, error: null };
      }
      // Care profile: same rules as supabase/migrations/20261201130000_child_care_profile.sql (tests/db/test_care_profile.py
      // proves the real SQL): owners and parents only; per-key merge, last writer wins by the time of the decision.
      // The arrival (migration 20261204300000): owners and parents only, a birth date not ahead; already born: unchanged
      if (name === "confirm_arrival") {
        window.__arrivalCalls = (window.__arrivalCalls || 0) + 1;
        if (window.__offline || opts.offline) return { data: null, error: { message: "TypeError: Failed to fetch" } };
        if (!["owner", "parent"].includes(myRole())) return { data: null, error: { code: "42501", message: "Only a parent of this child can confirm the arrival" } };
        const k = db.babies.find(x => x.id === args.p_baby); if (!k) return { data: null, error: { code: "42501", message: "Only a parent of this child can confirm the arrival" } };
        if (!args.p_dob || args.p_dob > phoneDay()) return { data: null, error: { code: "22023", message: "Choose the birth date (today or earlier)" } };
        if (k.birth_status !== "born") {
          Object.assign(k, { birth_status: "born", date_of_birth: args.p_dob, name: String(args.p_name || "").trim() || k.name, gender: args.p_gender || k.gender, arrival_confirmed_by: ME, arrival_confirmed_at: iso(Date.now()) });
          let row = db.child_care_profiles.find(r => r.baby_id === k.id); if (!row) { row = { baby_id: k.id, family_id: k.family_id, prefs: {}, version: 1 }; db.child_care_profiles.push(row); }
          row.prefs["birth.status"] = { v: "born", at: iso(Date.now()), by: ME };
        }
        return { data: JSON.parse(JSON.stringify(k)), error: null };
      }
      if (name === "set_care_profile") {
        window.__cpCalls = (window.__cpCalls || 0) + 1;
        if (window.__cpFail) return { data: null, error: window.__cpFail };
        if (!["owner", "parent"].includes(myRole())) return { data: null, error: { code: "42501", message: "Only a parent of this child can change its care profile" } };
        const b = db.babies.find(x => x.id === args.p_baby); if (!b) return { data: null, error: { code: "42501", message: "Only a parent of this child can change its care profile" } };
        const bst = (args.p_changes || {})["birth.status"];   // 'expected' only while not born (the column follows); 'born' only as an echo
        if (bst) { if (bst.v === "expected" && b.birth_status !== "born") b.birth_status = "expected";
          else if (!(bst.v === "born" && b.birth_status === "born")) return { data: null, error: { code: "42501", message: "The arrival is confirmed by a parent with confirm_arrival" } }; }
        let row = db.child_care_profiles.find(r => r.baby_id === args.p_baby);
        if (!row) { row = { baby_id: b.id, family_id: b.family_id, prefs: {}, version: 1 }; db.child_care_profiles.push(row); }
        for (const [k, e] of Object.entries(args.p_changes || {})) {
          if (!/^[a-z0-9_]{1,24}(\.[a-z0-9_]{1,32})?$/.test(k) || !e || typeof e !== "object" || !("v" in e)) return { data: null, error: { code: "22023", message: "not a care-profile key: " + k } };
          const at = new Date(Math.min(Date.parse(e.at || iso(Date.now())), Date.now())).toISOString(), old = row.prefs[k];
          if (!old || Date.parse(at) >= Date.parse(old.at)) row.prefs[k] = { v: e.v, at, by: ME };
        }
        row.updated_at = iso(Date.now()); row.updated_by = ME;
        return { data: JSON.parse(JSON.stringify(row.prefs)), error: null };
      }
      // Family overview in one request (supabase/migrations/20261203300000_family_glance.sql; tests/db/test_family_glance.py
      // proves the real SQL). Built from the same table reads, so this fake's visibility rules apply as RLS would.
      if (name === "family_glance") {
        window.__glanceCalls = (window.__glanceCalls || 0) + 1;
        if (window.__glanceFnMissing) return { data: null, error: { code: "PGRST202", message: "Could not find the function public.family_glance" } };
        const ids = [...new Set(args.p_baby_ids || [])], K = ["feeding", "food", "diaper", "potty"], F = "id,baby_id,kind,title,occurred_at,created_by,in_progress";
        try {
        const running = q("activities").select(F).in("baby_id", ids).eq("in_progress", true)._now().data || [];
        const rows = [], tasks = [];
        for (const id of ids) {
          const r = q("activities").select(F).eq("baby_id", id).in("kind", K).eq("in_progress", false).order("occurred_at", { ascending: false }).limit(60)._now().data || [];
          for (const k of K) if (!r.some(a => a.kind === k)) r.push(...(q("activities").select(F).eq("baby_id", id).eq("kind", k).eq("in_progress", false).order("occurred_at", { ascending: false }).limit(1)._now().data || []));
          rows.push(...r);
          tasks.push(...(q("tasks").select("id,baby_id,title,due_at,category,source,description,completed_at").eq("baby_id", id).is("completed_at", null).order("due_at").limit(8)._now().data || []));
        }
        rows.sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)));
        return { data: { running, rows, tasks }, error: null };
        } catch (error) { return { data: null, error }; }
      }
      if (name === "remove_family_member") { const i = db.family_members.findIndex(m => m.user_id === args.p_user); if (i >= 0) db.family_members.splice(i, 1); return { data: null, error: null }; }
      return { data: "fam1", error: null };
    },
    auth: { getSession: async () => ({ data: { session: sess } }), onAuthStateChange: cb => { window.__authCb = cb; return { data: { subscription: { unsubscribe() { } } } }; },   // tests: __authCb("SIGNED_OUT", null) signOut: async () => ({}), signInWithPassword: async () => ({ data: { session: sess } }),
      refreshSession: async () => { window.__refreshes = (window.__refreshes || 0) + 1; if (window.__refreshFails) return { data: { session: null }, error: { message: "Invalid Refresh Token: Refresh Token Not Found" } }; window.__authExpired = false; return { data: { session: sess }, error: null }; },
      signUp: async ({ options } = {}) => { window.__signUpData = options?.data || null; return { data: { session: null, user: { id: "new-user", user_metadata: options?.data || {} } }, error: null }; },
      updateUser: async ({ data } = {}) => { sess.user.user_metadata = { ...(sess.user.user_metadata || {}), ...(data || {}) }; return { data: { user: JSON.parse(JSON.stringify(sess.user)) }, error: null }; } },
    storage: { from: () => ({
      upload: async (p, f) => { window.__uploads = (window.__uploads || []).concat([{ path: p, type: f?.type, size: f?.size }]); return { data: { path: p }, error: null }; },
      remove: async ps => { window.__removed = (window.__removed || []).concat(ps); return { data: [], error: null }; },
      createSignedUrl: async p => ({ data: { signedUrl: window.__photoSvg(p) }, error: null }),
      createSignedUrls: async ps => ({ data: ps.map(p => ({ path: p, signedUrl: window.__photoSvg(p), error: null })), error: null }) }) },
    functions: { invoke: async (name, { body, method } = {}) => {
      if (name === "push" && body?.action === "test") {   // test notification: what Apple answered for each of my phones
        window.__pushTests = (window.__pushTests || 0) + 1;
        const mine = db.push_subscriptions.filter(s => s.user_id === ME), how = window.__pushAnswer || "ok";
        const results = mine.map(s => how === "ok" ? { endpoint: s.endpoint, service: "web.push.apple.com", ok: true, status: 201, reason: "" }
          : how === "expired" ? { endpoint: s.endpoint, service: "web.push.apple.com", ok: false, status: 410, reason: "ExpiredSubscription" }
          : { endpoint: s.endpoint, service: "web.push.apple.com", ok: false, status: 403, reason: "BadJwtToken" });
        if (how === "expired") db.push_subscriptions = db.push_subscriptions.filter(s => s.user_id !== ME);
        return { data: { results }, error: null };
      }
      if (name === "push") return { data: { publicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" }, error: null };
      window.__invoked = (window.__invoked || []).concat([{ name, body }]);
      if (name === "delete-account") {   // like the real function: last parent erases the family, otherwise just leaves
        if (body?.confirm !== "DELETE") return { data: { error: "not_confirmed" }, error: null };
        const others = db.family_members.filter(m => m.user_id !== ME);
        if (!others.length) Object.keys(db).forEach(t => { if (Array.isArray(db[t])) db[t] = db[t].filter(r => r.family_id !== "fam1" && r.id !== "fam1"); });
        else db.family_members = others;
        window.__deleted = true; return { data: { ok: true }, error: null };
      }
      if (opts.ai === "off") return { data: { error: "not_configured" }, error: null };
      if (name === "ai-assistant" && opts.ai === "limit") return { data: { error: "limit", message: "You've reached today's limit of 80 AI requests. It resets over the next 24 hours." }, error: null };
      if (name === "ai-assistant" && opts.ai === "billing") return { data: { error: "billing", message: "The AI account has no credit left. Add credit or billing at console.anthropic.com (Settings, Billing), then try again." }, error: null };
      if (name === "ai-assistant") {
        const save = (kind, role, content) => db.ai_messages.push({ id: id(), user_id: ME, family_id: "fam1", baby_id: body.baby_id, kind, role, content, created_at: iso(Date.now() + db.ai_messages.length) });
        if (body.action === "chat") { save("chat", "user", body.message); const reply = "Here are some ideas about **" + body.message.slice(0, 20) + "**:\n- tip one\n- tip two\nSee your doctor if worried."; save("chat", "assistant", reply); return { data: { reply }, error: null }; }
        if (body.action === "parse_log") {
          save("voice", "user", body.text); const t = body.text.toLowerCase(), entries = [];
          if (t.includes("breast")) entries.push({ kind: "feeding", title: "Breastfeeding", details: "Side: Right · Amount: 20 ml", occurred_local: body.now_local, uncertain: false, flags: [] });
          if (t.includes("wet")) entries.push({ kind: "diaper", title: "Wet", details: "", occurred_local: body.now_local, uncertain: true, flags: ["Check the time"] });
          return { data: { entries, note: entries.length ? "" : "I couldn't find anything to log in that." }, error: null };
        }
      }
      return { data: { draft: { readable: true, was_sick: true, issue: "Cold and cough", symptoms: "runny nose, fever 38.5°C", diagnosis: "Upper respiratory tract infection", doctor_name: "Dr. Rao",
        medicines: [{ name: "Paracetamol drops 100 mg/ml", dose: "0.6 ml", frequency: "TDS", repeat_hours: 8, duration_days: 3, notes: "if fever" }, { name: "Saline nasal drops", dose: "2 drops", frequency: "SOS", repeat_hours: null, uncertain: true }],
        warnings: "Second medicine is hard to read." } }, error: null };
    } },
    channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },
    removeChannel: () => {}
  }) };
})();

// Kangabooh review environment: synthetic families for the owner's review. REVIEW ONLY: never shipped with the app.
// Served by tools/review/review_server.py right after tests/mock-supabase.js (the in-memory fake database), before
// app.js loads. It fills window.__db with plausible, obviously invented records for the chosen scenario
// (window.__REVIEW.seed) and, once the app has opened, takes the reviewer to the scenario's first screen
// (window.__REVIEW.start). Nothing here is clinical guidance: medicines, vaccines and visits are records a parent
// typed in, with doses "as prescribed"; the app never suggests vaccine dates and this file only records past doses.
(function () {
  var R = window.__REVIEW || {}, db = window.__db, cfg = R.seed || {};
  if (!db) return;
  var ME = "user-me", PARTNER = "user-partner", MOM = "user-mom";
  var M = 60000, H = 3600000, DAY = 86400000, now = Date.now();
  var n = 1, rid = function (p) { return "rv-" + p + "-" + (n++); };
  var iso = function (t) { return new Date(t).toISOString(); };
  var pad = function (x) { return (x < 10 ? "0" : "") + x; };
  var ld = function (t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var dobMs = function (b) { return new Date(b.date_of_birth + "T00:00:00").getTime(); };
  var ageDays = function (b) { return Math.floor((now - dobMs(b)) / DAY); };
  // A small repeatable wobble so two children never get identical numbers.
  var seedN = 7; function wob(k) { seedN = (seedN * 9301 + 49297 + k) % 233280; return seedN / 233280; }
  function stage(days) { return days < 42 ? "newborn" : days < 160 ? "infant" : days < 215 ? "solids" : days < 365 ? "explorer" : "toddler"; }

  // ---------- new account from zero: signed out, empty database, create_family adds this person ----------
  if (cfg.signup) {
    ["babies", "activities", "tasks", "documents", "growth_records", "notifications", "reminder_rules", "care_notes"].forEach(function (t) { db[t] = []; });
    db.family_members = []; db.profiles = db.profiles.filter(function (p) { return p.user_id !== ME; });
    var mk = window.supabase.createClient;
    window.supabase.createClient = function () {
      var c = mk.apply(this, arguments), rpc = c.rpc, listeners = [], sess = null;
      c.rpc = function (name, args) {
        if (name === "create_family") {   // like the database function: the creator becomes the owner of a new space
          db.families[0].name = (args && args.p_name) || "Our family";
          if (!db.family_members.some(function (m) { return m.user_id === ME; })) db.family_members.push({ family_id: "fam1", user_id: ME, role: "owner", all_children: true, health_access: true });
          return Promise.resolve({ data: "fam1", error: null });
        }
        return rpc.apply(this, arguments);
      };
      var start = function (data) { sess = { user: { id: ME, email: "new.parent@example.test", user_metadata: data || {} } }; listeners.forEach(function (f) { setTimeout(function () { f("SIGNED_IN", sess); }, 0); }); return sess; };
      c.auth.getSession = function () { return Promise.resolve({ data: { session: sess } }); };
      c.auth.onAuthStateChange = function (f) { listeners.push(f); return { data: { subscription: { unsubscribe: function () {} } } }; };
      c.auth.signUp = function (o) { var s = start(o && o.options && o.options.data); return Promise.resolve({ data: { session: s, user: s.user }, error: null }); };
      c.auth.signInWithPassword = function () { var s = start({ privacy_consent_version: "2026-11-30", guardian_confirmed: true }); return Promise.resolve({ data: { session: s }, error: null }); };
      c.auth.signOut = function () { sess = null; listeners.forEach(function (f) { f("SIGNED_OUT", null); }); return Promise.resolve({}); };
      var upd = c.auth.updateUser;
      c.auth.updateUser = function (o) { if (sess && o && o.data) sess.user.user_metadata = Object.assign({}, sess.user.user_metadata, o.data); return sess ? Promise.resolve({ data: { user: JSON.parse(JSON.stringify(sess.user)) }, error: null }) : upd.apply(this, arguments); };
      return c;
    };
    hooks(); return;
  }
  if (!cfg.family) { hooks(); return; }

  // ---------- the family ----------
  var kids = db.babies;
  kids[0].name = cfg.names ? cfg.names[0] : kids[0].gender === "girl" ? "Myra" : "Aarav";
  if (kids[1] && cfg.names && cfg.names[1]) kids[1].name = cfg.names[1];
  if (cfg.sibling) {   // a second child with its own birthday, gender and records (siblings of different ages)
    kids.push({ id: "baby2", family_id: "fam1", name: cfg.sibling.name, date_of_birth: ld(now - cfg.sibling.ageDays * DAY), gender: cfg.sibling.gender,
      photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: true, created_at: iso(now - cfg.sibling.ageDays * DAY + DAY),
      birth_status: "born", arrival_confirmed_by: ME, arrival_confirmed_at: iso(now - cfg.sibling.ageDays * DAY + DAY) });
  }
  // Replace the test suite's generic newborn day with records that fit each child's age.
  db.activities = []; db.growth_records = []; db.tasks = []; db.documents = []; db.notifications = []; db.reminder_rules = [];
  if (cfg.people) {   // e.g. a grandparent or nanny on this phone: rename "me", and mum joins as a parent
    var me = db.profiles.find(function (p) { return p.user_id === ME; });
    if (me) Object.assign(me, cfg.people.me);
    db.family_members.push({ family_id: "fam1", user_id: MOM, role: "parent", all_children: true, health_access: true });
    db.profiles.push({ user_id: MOM, display_name: "Diksha", parent_role: "mother", last_seen_at: iso(now - 35 * M) });
  }
  var mum = cfg.people ? MOM : ME;

  function act(b, kind, title, details, at, extra) {
    var a = Object.assign({ id: rid("a"), family_id: "fam1", baby_id: b.id, kind: kind, title: title, details: details || "", occurred_at: iso(at), created_at: iso(at),
      created_by: wob(1) < 0.55 ? mum : PARTNER, in_progress: false, ended_at: null, data: {} }, extra || {});
    db.activities.push(a);
    if (kind === "growth" && window.__syncGrowth) window.__syncGrowth(a);
    return a;
  }

  // ---------- a believable last day and a half ----------
  var P = {
    newborn:  { feed: 2.7, awake: 1.1, nap: [1.4, 2.1], wake: 3.0, diaper: 2.8, milk: "breast", bed: 20.5, up: 6.5, meals: [] },
    infant:   { feed: 3.2, awake: 1.8, nap: [0.9, 1.6], wake: 4.5, diaper: 3.4, milk: "mixed", bed: 20.5, up: 6.5, meals: [] },
    solids:   { feed: 3.6, awake: 2.3, nap: [0.8, 1.5], wake: 6.0, diaper: 3.8, milk: "bottle", bed: 20.25, up: 6.5, meals: [[12.5, "Lunch"]] },
    explorer: { feed: 4.2, awake: 3.0, nap: [1.0, 1.5], wake: 0, diaper: 4.0, milk: "bottle", bed: 20, up: 6.5, meals: [[8, "Breakfast"], [12.5, "Lunch"], [18.75, "Dinner"]] },
    toddler:  { feed: 0, awake: 5.0, nap: [1.6, 1.8], wake: 0, diaper: 3.4, milk: "cup", bed: 20, up: 6.75, meals: [[8, "Breakfast"], [12.5, "Lunch"], [16, "Snack"], [19, "Dinner"]] }
  };
  var TRIED = ["Ragi porridge", "Banana", "Moong dal khichdi", "Apple puree", "Sweet potato", "Curd", "Idli", "Pear", "Carrot", "Suji upma", "Papaya", "Paneer"];
  function hoursAt(dayStart, h) { return dayStart + h * H; }
  function midnight(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dayLog(b) {
    var st = stage(ageDays(b)), p = P[st], from = now - 34 * H, until = now - 8 * M, list = [];
    var keep = function (s, e) { return s >= from && s <= until && (!e || e <= now - 3 * M); };
    var sleeps = [], side = 0, fedTimes = [];
    // nights (yesterday's and, after midnight or late evening, tonight's)
    [-2, -1, 0].forEach(function (k) {
      var d0 = midnight(now) + k * DAY, s = hoursAt(d0, p.bed), e = Math.min(hoursAt(d0 + DAY, p.up), until - 20 * M);
      if (e - s < H) return;
      if (p.wake) { var t = s; while (t + p.wake * H < e) { sleeps.push([t, t + p.wake * H, "Night sleep"]); fedTimes.push(t + p.wake * H + 4 * M); t += p.wake * H + 35 * M; } if (e - t > 5 * M) sleeps.push([t, e, "Night sleep"]); }
      else sleeps.push([s, e, "Night sleep"]);
      // days
      var ds = hoursAt(d0 + DAY, p.up), de = hoursAt(d0 + DAY, p.bed), t2 = ds + p.awake * H, i = 0;
      while (t2 + 0.5 * H < de) { var len = (p.nap[0] + (p.nap[1] - p.nap[0]) * wob(i)) * H, ne = Math.min(t2 + len, de - 10 * M); sleeps.push([t2, ne, "Nap"]); t2 = ne + p.awake * H; i++; }
      if (p.feed) for (var f = ds + 10 * M; f < de; f += p.feed * H) fedTimes.push(f);
      else { fedTimes.push(ds + 15 * M); fedTimes.push(de - 30 * M); }
      p.meals.forEach(function (m) { var at = hoursAt(d0 + DAY, m[0]); if (keep(at)) list.push(["meal", at, m[1]]); });
      for (var dd = ds + 5 * M; dd < de; dd += p.diaper * H) list.push(["diaper", dd]);
      if (st === "toddler") { list.push(["potty", ds + 2.2 * H]); list.push(["potty", ds + 7.6 * H]); }
      list.push(["bath", hoursAt(d0 + DAY, st === "newborn" ? 11 : 19.4)]);
    });
    sleeps.forEach(function (s) {
      if (!keep(s[0], s[1])) return;
      var mins = Math.round((s[1] - s[0]) / M);
      act(b, "sleep", s[2], "Duration: " + (mins >= 60 ? (Math.round(mins / 30) / 2) + " hours" : mins + " min"), s[0], { ended_at: iso(s[1]), data: { sleep_type: s[2] === "Nap" ? "nap" : "night" } });
    });
    fedTimes.forEach(function (t, i) {
      // a feed that falls in a nap waits until the nap ends
      sleeps.forEach(function (s) { if (s[2] === "Nap" && t > s[0] && t < s[1]) t = s[1] + 5 * M; });
      if (!keep(t)) return;
      if (p.milk === "breast" || (p.milk === "mixed" && i % 2 === 0)) { side = 1 - side; act(b, "feeding", "Breastfeeding", "Side: " + (side ? "Left" : "Right") + " · Duration: " + [10, 15, 15, 20][i % 4] + " min", t); }
      else if (p.milk === "cup") act(b, "feeding", "Bottle", "Amount: " + [150, 180][i % 2] + " ml", t);
      else act(b, "feeding", st === "infant" ? "Expressed milk" : "Formula", "Amount: " + (st === "infant" ? [120, 130, 140][i % 3] : [150, 170, 180][i % 3]) + " ml", t);
    });
    var tried = foodsFor(b), mi = 0;
    list.forEach(function (x, i) {
      if (!keep(x[1])) return;
      if (x[0] === "diaper") act(b, "diaper", ["Wet", "Wet + poop", "Wet"][i % 3], i % 3 === 1 ? "Diaper colour: " + (st === "newborn" ? "Mustard" : "Brown") + " · Consistency: Soft" : "", x[1]);
      else if (x[0] === "potty") act(b, "potty", i % 2 ? "Pee in potty" : "Tried, nothing", i % 2 ? "Prompt: We reminded" : "", x[1]);
      else if (x[0] === "bath") act(b, "bath", st === "newborn" ? "Sponge bath" : "Full bath", "", x[1]);
      else if (x[0] === "meal" && tried.length) {
        var foods = [tried[mi % tried.length], tried[(mi + 3) % tried.length]].filter(function (f, j, a) { return a.indexOf(f) === j; }); mi++;
        if (st === "solids") foods = foods.slice(0, 1);
        act(b, "food", x[2], "Foods: " + foods.join(", ") + " · Amount: " + (st === "solids" ? "A few spoons" : "Half a bowl") + " · Liked: " + (mi % 3 ? "Loved it" : "Okay"), x[1], { data: { foods: foods, meal: x[2] } });
      }
    });
  }
  // Foods tried since about 6 months: the first taste of each, a few weeks apart, plus the meals above.
  function foodsFor(b) {
    var d = ageDays(b); if (d < 170) return [];
    var start = dobMs(b) + 172 * DAY, span = Math.max(4 * DAY, now - start - DAY), count = Math.min(TRIED.length, 2 + Math.floor((d - 170) / 14));
    return TRIED.slice(0, count).map(function (f, i) { return { f: f, at: start + span * i / count }; }).map(function (x) { return x.f; });
  }
  function firstTastes(b) {
    var d = ageDays(b); if (d < 170) return;
    var start = dobMs(b) + 172 * DAY, list = foodsFor(b), span = Math.max(4 * DAY, now - start - 2 * DAY);
    list.forEach(function (f, i) {
      var at = start + span * i / list.length + 12.5 * H - (start % DAY);
      act(b, "food", "Lunch", "Foods: " + f + " · Amount: A taste · Liked: " + (i % 4 === 3 ? "Okay" : "Loved it") + " · Reaction: None", Math.min(at, now - 2 * DAY), { data: { foods: [f], meal: "Lunch" } });
    });
  }
  // The same rules as the database trigger (and the mock): food entries roll up into baby_foods.
  function rollFoods(b) {
    var agg = {};
    db.activities.filter(function (a) { return a.baby_id === b.id && a.kind === "food"; }).sort(function (x, y) { return x.occurred_at < y.occurred_at ? -1 : 1; }).forEach(function (a) {
      (a.data.foods || []).forEach(function (f) { var k = f.trim().toLowerCase(), g = agg[k] = agg[k] || { food: f, first: a.occurred_at, n: 0 }; g.last = a.occurred_at; g.n++; var lk = (a.details.match(/Liked:\s*([^·]+?)\s*(?:·|$)/) || [])[1]; if (lk) g.liked = lk; });
    });
    Object.keys(agg).forEach(function (k) { var g = agg[k]; db.baby_foods.push({ id: rid("f"), family_id: "fam1", baby_id: b.id, food: g.food, food_key: k, allergy: false, notes: null, created_at: g.first, first_tried_at: g.first, last_tried_at: g.last, times: g.n, liked: g.liked || null, reaction: null, reaction_at: null }); });
  }

  // ---------- growth: measurements typed in at check-ups (typical-looking values, invented) ----------
  var MO = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 18, 21, 24, 30, 36, 48, 60];
  var MED = {
    boy:  { w: [3.3, 4.5, 5.6, 6.4, 7.0, 7.5, 7.9, 8.3, 8.6, 8.9, 9.6, 10.3, 10.9, 11.5, 12.2, 13.3, 14.3, 16.3, 18.3], l: [49.9, 54.7, 58.4, 61.4, 63.9, 65.9, 67.6, 69.2, 70.6, 72.0, 75.7, 79.1, 82.3, 85.1, 87.8, 91.9, 96.1, 103.3, 110.0], h: [34.5, 37.3, 39.1, 40.5, 41.6, 42.6, 43.3, 44.0, 44.5, 45.0, 46.1, 46.8, 47.4, 47.9, 48.3, 48.9, 49.5, 50.0, 50.7] },
    girl: { w: [3.2, 4.2, 5.1, 5.8, 6.4, 6.9, 7.3, 7.6, 7.9, 8.2, 8.9, 9.6, 10.2, 10.9, 11.5, 12.7, 13.9, 16.1, 18.2], l: [49.1, 53.7, 57.1, 59.8, 62.1, 64.0, 65.7, 67.3, 68.7, 70.1, 74.0, 77.5, 80.7, 83.7, 86.4, 90.7, 95.1, 102.7, 109.4], h: [33.9, 36.5, 38.3, 39.5, 40.6, 41.5, 42.2, 42.8, 43.4, 43.8, 44.9, 45.7, 46.2, 46.7, 47.2, 47.9, 48.5, 49.3, 49.9] }
  };
  function med(g, k, months) {
    var t = MED[g === "girl" ? "girl" : "boy"][k];
    for (var i = 1; i < MO.length; i++) if (months <= MO[i]) return t[i - 1] + (t[i] - t[i - 1]) * (months - MO[i - 1]) / (MO[i] - MO[i - 1]);
    return t[t.length - 1];
  }
  function growth(b) {
    var d = ageDays(b), f = 0.97 + wob(3) * 0.06, days = [0];
    if (d < 21) days = [0, 4, Math.max(6, d - 1)];
    else [5, 14, 42, 75, 105, 135, 183, 228, 274, 365, 456, 548, 640, 730, 913, 1095, 1278, 1460, 1642, 1825].forEach(function (x) { if (x < d - 2) days.push(x); });
    days.forEach(function (x, i) {
      var at = dobMs(b) + x * DAY + 10.5 * H, m = x / 30.44, w = med(b.gender, "w", m) * f;
      if (x > 0 && x < 8) w = med(b.gender, "w", 0) * f * (x < 6 ? 0.94 : 0.98);   // newborns lose a little first
      act(b, "growth", "Weight", "Measurement: " + w.toFixed(2) + " kg", at);
      if (i % 2 === 0 || i === days.length - 1) {
        act(b, "growth", "Height", "Measurement: " + (med(b.gender, "l", m) * (0.99 + wob(5) * 0.02)).toFixed(1) + " cm", at + M);
        act(b, "growth", "Head circumference", "Measurement: " + (med(b.gender, "h", m) * (0.99 + wob(6) * 0.02)).toFixed(1) + " cm", at + 2 * M);
      }
    });
  }

  // ---------- health records ----------
  var VAX = [[1, "At birth", ["BCG", "OPV 0", "Hepatitis B 1"]], [44, "6 weeks", ["Pentavalent 1", "OPV 1", "Rotavirus 1", "fIPV 1", "PCV 1"]],
    [73, "10 weeks", ["Pentavalent 2", "OPV 2", "Rotavirus 2"]], [101, "14 weeks", ["Pentavalent 3", "OPV 3", "Rotavirus 3", "fIPV 2", "PCV 2"]],
    [276, "9 months", ["MR 1", "PCV booster"]], [490, "16 months", ["MR 2", "DPT booster 1", "OPV booster"]]];
  function health(b, i) {
    var d = ageDays(b), dob = dobMs(b), doc = "Dr. Mehta";
    // vaccinations the parent recorded as given (past dates only; Kangabooh never suggests dates)
    VAX.forEach(function (g) { if (g[0] < d - 1) g[2].forEach(function (name) { var on = ld(dob + g[0] * DAY);
      db.vaccinations.push({ id: rid("v"), family_id: "fam1", baby_id: b.id, name: name, age_label: g[1], due_on: on, given_on: on, status: "given", place: "City Children's Clinic", batch_no: null, notes: null, certificate_path: null, source_task_id: null, from_auto_list: false, created_at: iso(dob + g[0] * DAY) }); }); });
    // the last visit, with the doctor's note as a document
    var visit = now - Math.min(Math.max(3, d - 2), 12 + i * 3) * DAY;
    db.documents.push({ id: rid("d"), family_id: "fam1", baby_id: b.id, doctor_name: doc, visit_date: ld(visit), notes: "Routine check-up. Weight and length written in the growth record. (Sample note.)", file_path: "fam1/" + b.id + "/rv-visit.pdf", created_at: iso(visit) });
    // an upcoming appointment
    var appt = midnight(now) + (5 + i) * DAY + 10.5 * H;
    var ap = { id: rid("ap"), family_id: "fam1", baby_id: b.id, reason: d < 30 ? "Weight check" : "Routine check-up", starts_at: iso(appt), doctor_name: doc, place: "City Children's Clinic", notes: "Ask about sleep at night\nBring the vaccination card", status: "scheduled", document_id: null, created_at: iso(now - 2 * DAY) };
    db.appointments.push(ap);
    // a medicine plan with dose records: daily drops as prescribed (ongoing) and, from 3 months, a short course
    var vit = { id: rid("m"), family_id: "fam1", baby_id: b.id, kind: "supplement", name: "Vitamin D drops", dose: "As prescribed", repeat_hours: 24, start_on: ld(dob + 7 * DAY), end_on: null, active: true, notes: "Prescribed by " + doc, illness_id: null, created_at: iso(dob + 7 * DAY) };
    db.medications.push(vit);
    var plans = [vit];
    if (d >= 90) {
      var sal = { id: rid("m"), family_id: "fam1", baby_id: b.id, kind: "medicine", name: "Saline nose drops", dose: "As prescribed", repeat_hours: 8, start_on: ld(now - DAY), end_on: ld(now + 2 * DAY), active: true, notes: "For a blocked nose, from the visit note", illness_id: null, created_at: iso(now - DAY - 2 * H) };
      db.medications.push(sal); plans.push(sal);
    }
    plans.forEach(function (m) {
      var step = m.repeat_hours * H, last = now - (m.repeat_hours === 24 ? 3.5 * H : 2 * H);
      for (var t = last, k = 0; t > now - 2 * DAY && k < 6; t -= step, k++) {
        if (t < new Date(m.start_on + "T00:00:00").getTime()) break;
        act(b, "medicine", m.name, "Medicine status: Given · " + m.dose, t, { data: { status: "Given", medication_id: m.id } });
      }
      db.tasks.push({ id: rid("t"), family_id: "fam1", baby_id: b.id, title: m.name, description: m.dose, due_at: iso(last + step), repeat_hours: m.repeat_hours, category: "medicine", medication_id: m.id,
        completed_at: null, created_at: iso(last), created_by: ME, repeat_until: m.end_on ? m.end_on + "T23:59:00.000Z" : null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null });
    });
    db.medical_profiles.push({ id: rid("mp"), family_id: "fam1", baby_id: b.id, blood_group: i ? "O+" : "B+", allergies: [], conditions: [], updated_at: iso(now - 20 * DAY) });
    return ap;
  }

  // ---------- routines: tasks, reminder rules, inbox ----------
  function routines(b, ap, k) {
    var st = stage(ageDays(b)), task = function (o) { var t = Object.assign({ id: rid("t"), family_id: "fam1", baby_id: b.id, description: "", repeat_hours: null, category: "task", completed_at: null, created_at: iso(now - DAY), created_by: ME, repeat_until: null, assigned_to: null, snoozed_until: null, skipped_at: null, source: "custom", template_key: null }, o); db.tasks.push(t); return t; };
    var book = task({ title: "Call the clinic to confirm the check-up", due_at: iso(now + 3 * H), assigned_to: PARTNER });
    task({ title: st === "toddler" ? "Pack the park bag" : "Wash and sterilise bottles", due_at: iso(midnight(now) + 21 * H), repeat_hours: 24 });
    var ps = k && dv(k, "potty.stage");
    task({ title: ps === "no_diapers" ? "Buy training pants" : ps === "night_only" ? "Buy night diapers" : st === "newborn" ? "Buy size 1 diapers" : st === "toddler" ? "Buy size 5 diapers" : "Buy size 3 diapers", due_at: null, completed_at: iso(now - 26 * H), completed_by: PARTNER });
    task({ title: "Send photos to Nani", due_at: iso(now - 2 * H), category: "task" });
    var fi = st === "newborn" ? 150 : st === "infant" ? 180 : 240;
    db.reminder_rules.push({ id: rid("r"), family_id: "fam1", baby_id: b.id, kind: "feeding", interval_minutes: fi, effective_from: "2000-01-01T00:00:00Z" }, { id: rid("r"), family_id: "fam1", baby_id: b.id, kind: "diaper", interval_minutes: 180, effective_from: "2000-01-01T00:00:00Z" });
    var note = function (o) { db.notifications.push(Object.assign({ id: rid("n"), user_id: ME, family_id: "fam1", baby_id: b.id, body: "", silent: false, read_at: null, dismissed_at: null, snoozed_until: null, pushed_at: null }, o)); };
    note({ key: "task:" + book.id, kind: "task", title: "✓ Call the clinic to confirm the check-up", body: b.name + " · due today", created_at: iso(now - 25 * M) });
    var dose = db.tasks.find(function (t) { return t.baby_id === b.id && t.category === "medicine"; });
    if (dose) note({ key: "medicine:" + dose.id, kind: "medicine", title: "💊 " + dose.title + " due soon", body: b.name, created_at: iso(now - 70 * M), read_at: iso(now - 60 * M) });
    if (ap) note({ key: "appt:" + ap.id, kind: "appointment", title: "📅 " + ap.reason + " with " + ap.doctor_name, body: b.name + " · " + new Date(ap.starts_at).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), created_at: iso(now - 3 * H) });
    note({ key: "report:" + ld(now), kind: "report", title: "📊 " + b.name + "'s week is ready", body: "Feeds, sleep and diapers at a glance", created_at: iso(now - 9 * H), read_at: iso(now - 8 * H) });
    if (!k) return;
    // The optional estimate reminders as the server engine sends them, only while the family's care profile keeps them
    // on (the same rule as GJ.reminderOn: feed estimates never stop by age; diaper estimates stop only after the
    // family says diapers are night-only or no longer in regular use). Words as the server writes them.
    var hi = (function () { try { return localStorage.getItem("kb.lang") === "hi"; } catch (e) { return false; } })();
    var last = function (kind) { return db.activities.filter(function (a) { return a.baby_id === b.id && a.kind === kind; }).sort(function (x, y) { return x.occurred_at < y.occurred_at ? 1 : -1; })[0]; };
    var at12 = function (a) { return new Date(a.occurred_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
    var lf = last("feeding"), ldp = last("diaper");
    if (lf && feedEstimateOn(k)) note({ key: "feeding:" + lf.id, kind: "feeding", title: hi ? "🍼 दूध का समय होने वाला है" : "🍼 Feed due soon", body: b.name + (hi ? " · दूध की आख़िरी एंट्री " : " · last feed at ") + at12(lf), created_at: iso(now - 15 * M) });
    if (ldp && diaperEstimateOn(k)) note({ key: "diaper:" + ldp.id, kind: "diaper", title: hi ? "🧷 डायपर देखने का समय होने वाला है" : "🧷 Diaper check soon", body: b.name + (hi ? " · डायपर की आख़िरी एंट्री " : " · last diaper at ") + at12(ldp), created_at: iso(now - 40 * M), read_at: iso(now - 30 * M) });
  }
  function dv(k, key) { var e = (k.dec || {})[key]; return e && typeof e === "object" ? e.v : e || null; }
  function feedEstimateOn(k) { var r = dv(k, "reminder.feed_estimate"); if (r) return r === "on"; return !(dv(k, "feeding.breast") === "past" && dv(k, "feeding.bottle") === "past"); }
  function diaperEstimateOn(k) { var r = dv(k, "reminder.diaper_estimate"); if (r) return r === "on"; return ["night_only", "no_diapers"].indexOf(dv(k, "potty.stage")) < 0; }

  // ---------- memories: milestones, firsts, words, foods, an album ----------
  function memories(b) {
    var d = ageDays(b), dob = dobMs(b), photo = function (k) { return " · Photo: fam1/" + b.id + "/rv-" + k + ".jpg"; }, made = [];
    var mem = function (title, text, atDay, ph) {
      if (atDay > d - 0.2) return null;
      var a = act(b, "note", title, text + (ph ? photo(ph) : ""), dob + atDay * DAY + 11 * H);
      if (title === "Milestone") db.baby_milestones.push({ id: rid("ms"), family_id: "fam1", baby_id: b.id, milestone_key: "memory:" + a.id, domain: "other", title: text, achieved_on: ld(a.occurred_at), note: null, photo_path: ph ? "fam1/" + b.id + "/rv-" + ph + ".jpg" : null, memory_id: a.id, created_at: a.occurred_at });
      made.push(a); return a;
    };
    mem("Photo memory", "Home from the hospital", 2, "home");
    mem("First time", "First bath at home", 6, "bath");
    mem("Photo memory", "Nani's first cuddle", Math.min(8, d - 1), "nani");
    mem("Milestone", "First real smile", 38, "smile");
    mem("Milestone", "Rolled over by herself".replace("herself", b.gender === "girl" ? "herself" : "himself"), 128, "roll");
    mem("First time", "First taste of ragi porridge", 173, "ragi");
    mem("Milestone", "Sat up without help", 205, "sit");
    mem("Milestone", "Started crawling", 250, "crawl");
    mem("Photo memory", "Diwali with the cousins", 300, "diwali");
    mem("Milestone", "First steps", 390, "steps");
    mem("Photo memory", "First birthday", 365, "birthday");
    mem("First time", "First haircut", 470, "haircut");
    // built-in milestones the parent ticked, on this child's own dates
    [[40, "s2_smile", "social", "Smiles when you talk or smile"], [50, "t2_coo", "talking", "Makes sounds other than crying"], [60, "m2_head", "movement", "Holds head up during tummy time"],
     [110, "t4_coo", "talking", "Coos back when you talk"], [125, "m4_push", "movement", "Pushes up onto elbows on tummy"], [180, "s6_laugh", "social", "Laughs"], [195, "c6_reach", "thinking", "Reaches to grab a toy"],
     [270, "t9_babble", "talking", "Babbles “mamama”, “bababa”"], [280, "m9_sit", "movement", "Sits without support"], [350, "t12_wave", "talking", "Waves bye-bye"], [380, "m12_stand", "movement", "Pulls up to stand"],
     [430, "m15_steps", "movement", "Takes a few steps on their own"], [470, "t15_words", "talking", "Says one or two words besides mama/dada"], [520, "m18_walk", "movement", "Walks without holding on"]
    ].forEach(function (m) { if (m[0] < d - 1) db.baby_milestones.push({ id: rid("ms"), family_id: "fam1", baby_id: b.id, milestone_key: m[1], domain: m[2], title: m[3], achieved_on: ld(dob + m[0] * DAY), note: null, photo_path: null, memory_id: null, created_at: iso(dob + m[0] * DAY) }); });
    [[300, "Mama"], [330, "Dada"], [400, "Ball"], [440, "Paani"], [480, "Nani"], [515, "Bye-bye"], [600, "Doggy"], [680, "More"]].forEach(function (w) {
      if (w[0] < d - 1) db.baby_words.push({ id: rid("w"), family_id: "fam1", baby_id: b.id, word: w[1], first_said_on: ld(dob + w[0] * DAY), note: null, created_at: iso(dob + w[0] * DAY) });
    });
    var pics = made.filter(function (a) { return /Photo:/.test(a.details); });
    if (pics.length >= 2) {
      var al = { id: rid("al"), family_id: "fam1", baby_id: b.id, name: d < 60 ? "Our first weeks" : "Little moments", cover_activity_id: pics[0].id, created_by: ME, created_at: iso(now - 3 * DAY) };
      db.albums.push(al); pics.slice(0, 6).forEach(function (a) { db.album_items.push({ id: rid("ai"), album_id: al.id, activity_id: a.id, family_id: "fam1", created_at: iso(now - 3 * DAY) }); });
    }
  }

  // ---------- Growing Journey: children at calendar-accurate ages, the family's decisions, age-fitting records ----------
  // JR.kids[i] = { name, gender, dob (set by the prelude from the chosen age), m, dec: { key: { v, sinceM } }, milk,
  // gest, nightFeed }. The last day and a half follows the age AND the family's decisions: a two-year-old who eats meals
  // and uses the potty has meals and potty records, never newborn breastfeeds. Decisions keep the month they were made
  // (their time and author), so the app shows them as the family's own, confirmed choices.
  var TODDLER_FOODS = [["Poha", "Banana"], ["Dal rice", "Carrot"], ["Roti", "Paneer"], ["Idli", "Sambar"], ["Curd rice", "Cucumber"], ["Vegetable upma", "Apple"], ["Khichdi", "Ghee"], ["Dosa", "Coconut chutney"], ["Rajma rice", "Beetroot"], ["Fruit bowl", "Curd"]];
  var JRflags = {};
  function journeyFamily(JR) {
    JRflags = JR;
    var list = JR.kids || [];
    db.babies = list.map(function (k, i) {
      var dms = new Date(k.dob + "T00:00:00").getTime();
      return { id: "baby" + (i + 1), family_id: "fam1", name: k.name, date_of_birth: k.dob, gender: k.gender, photo_path: null, custom_activities: [], hidden_suggestions: [], auto_daily_tasks: true,
        created_at: iso(Math.min(now - 20 * DAY, dms + DAY) + i * 1000),
        // the server's word (migration 20261204300000): a born child's arrival was confirmed by a parent; a due date ahead is expected
        birth_status: dms > now ? "expected" : "born", arrival_confirmed_by: dms > now ? null : ME, arrival_confirmed_at: dms > now ? null : iso(Math.min(now, dms + DAY)) };
    });
    kids = db.babies;
    // the family's decisions: made when the child was `sinceM` months old (never in the future), by Diksha or Rahul
    db.child_care_profiles = list.map(function (k, i) {
      var dms = dobMs(db.babies[i]), prefs = {}, j = 0;
      Object.keys(k.dec || {}).forEach(function (key) {
        var e = k.dec[key], m = e.sinceM || 0, y = new Date(dms); y.setMonth(y.getMonth() + Math.floor(m)); var at = y.getTime() + (m % 1) * 30 * DAY + 10 * H + (j++) * 7 * M;
        at = Math.max(dms + 2 * DAY, Math.min(at, now - 2 * DAY - j * H));
        prefs[key] = { v: e.v, at: iso(at), by: j % 2 ? PARTNER : ME };
      });
      prefs._v = { v: 1, at: iso(dms + DAY) };
      return { baby_id: "baby" + (i + 1), family_id: "fam1", prefs: prefs, version: 1, updated_at: iso(now - DAY) };
    });
    if (cfg.people) {   // a nanny or grandparent on this phone (renamed above); mum joins as a parent
      db.family_members = db.family_members.filter(function (x) { return x.user_id !== MOM; });
      db.family_members.push({ family_id: "fam1", user_id: MOM, role: "parent", all_children: true, health_access: true });
    }
    list.forEach(function (k, i) {
      var b = db.babies[i]; seedN = 7 + i * 13;
      if (k.gest) db.medical_profiles.push({ id: rid("mp"), family_id: "fam1", baby_id: b.id, gestation_weeks: k.gest, birth_weight_kg: 1.7, blood_group: null, allergies: [], conditions: [], updated_at: iso(now - 20 * DAY) });
      if (ageDays(b) < 0) { expecting(b); return; }
      if (JR.empty) return;
      growth(b); if (jFoodLevel(k) > 0) firstTastes(b); journeyDay(b, k); rollFoods(b);
      var ap = health(b, i); routines(b, ap, k); memories(b);
    });
    if (JR.awayDays) {   // Diksha was away: everything since then was logged by Rahul
      var since = now - JR.awayDays * DAY;
      db.activities.forEach(function (a) { if (Date.parse(a.occurred_at) > since) { a.created_by = PARTNER; a.created_at = a.occurred_at; } });
    }
    if (JR.shiftDays) {   // nothing logged for a few days: the same family, every record moved back
      var sh = JR.shiftDays * DAY;
      db.activities.forEach(function (a) { if (a.kind !== "growth" && a.kind !== "note") { a.occurred_at = iso(Date.parse(a.occurred_at) - sh); a.created_at = a.occurred_at; if (a.ended_at) a.ended_at = iso(Date.parse(a.ended_at) - sh); } });
      db.notifications = db.notifications.filter(function (x) { return x.kind !== "feeding" && x.kind !== "diaper"; });
    }
    if (JR.narrow) window.__reviewNarrow = narrowAccess;
  }
  // An expected child, exactly as the app's own "We're expecting" choice makes one: a due date ahead in babies.date_of_birth
  // and the family's word birth.status = "expected" in the shared care profile (said a few days ago, by Diksha). Nothing
  // is logged and nothing is scheduled; the hospital bag starts with the app's own suggested list, one item packed.
  function expecting(b) {
    var row = db.child_care_profiles.find(function (r) { return r.baby_id === b.id; }), at = iso(now - 5 * DAY);
    if (!row) { row = { baby_id: b.id, family_id: "fam1", prefs: {}, version: 1, updated_at: at }; db.child_care_profiles.push(row); }
    row.prefs = { _v: { v: 1, at: at }, "birth.status": { v: "expected", at: at, by: ME }, "bag.papers": { v: "done", at: iso(now - 2 * DAY), by: PARTNER } };
    row.updated_at = at;
  }
  // Review action for "Access narrowed to one child": what the server would send after the owner narrows this person's
  // access (row-level security hides the other child), then the app's own background check.
  function narrowAccess() {
    var keep = "baby2", gone = db.babies.filter(function (x) { return x.id !== keep; }).map(function (x) { return x.id; });
    db.family_members.forEach(function (x) { if (x.user_id === ME) x.all_children = false; });
    db.member_child_access = [{ family_id: "fam1", user_id: ME, baby_id: keep }];
    ["babies", "activities", "tasks", "documents", "growth_records", "vaccinations", "appointments", "medications", "medical_profiles", "child_care_profiles", "baby_milestones", "baby_foods", "baby_words", "albums", "notifications"].forEach(function (tb) {
      if (db[tb]) db[tb] = db[tb].filter(function (r) { return gone.indexOf(tb === "babies" ? r.id : r.baby_id) < 0; });
    });
    try { refreshWorkspace(); } catch (e) { console.warn("review narrow:", e); }   // eslint-disable-line no-undef
    var pill = document.getElementById("rv-pill"); if (pill) { pill.textContent = "Review: access now Anaya only"; pill.disabled = true; }
  }
  function jFoodLevel(k) {
    var v = dv(k, "feeding.food"), m = k.m;
    if (v === "no" || v === "past") return 0;
    if (v !== "yes" && m < 6) return 0;
    return m < 7 ? 1 : m < 9 ? 2 : m < 12 ? 3 : 5;
  }
  function journeyDay(b, k) {
    var m = typeof k.m === "number" ? k.m + (k.d || 0) / 30.44 : ageDays(b) / 30.44, from = now - 34 * H, until = now - 8 * M;
    var keep = function (s, e) { return s >= from && s <= until && (!e || e <= now - 3 * M); };
    var bv = dv(k, "feeding.breast"), bov = dv(k, "feeding.bottle"), cv = dv(k, "feeding.cup"), st = dv(k, "potty.stage"), nv = dv(k, "sleep.naps");
    var breast = bv ? bv === "yes" : bov !== "yes" && m < 24;
    var bottle = bov === "yes";
    var cupMilk = cv === "cup" || cv === "both" || (!breast && !bottle && m >= 12);
    var bottleTitle = k.milk || "Formula", food = jFoodLevel(k);
    var naps = nv === "no" ? 0 : m < 3 ? 4 : m < 9 ? 3 : m < 15 ? 2 : m < 42 ? 1 : 0;
    var napLen = m < 3 ? [0.8, 1.6] : m < 9 ? [1.0, 1.5] : m < 15 ? [1.1, 1.6] : [1.5, 1.9];
    var wakes = m < 1 ? 3 : m < 6 ? 2 : m < 9 ? 1 : m < 12 && breast ? 1 : k.nightFeed && breast && m < 36 ? 1 : 0;
    var up = m < 3 ? 6.5 : 6.75, bed = m < 3 ? 21 : m < 12 ? 20.25 : 20.5;
    var dGap = m < 1 ? 2.6 : m < 3 ? 3 : m < 12 ? 3.3 : 3.6;
    var potN = { exploring: 2, both: 4, mostly_potty_day: 5, night_only: 6, no_diapers: 6, diaper_back: 1 }[st] || 0;
    var dayDiapers = st === "night_only" || st === "no_diapers" ? "none" : st === "mostly_potty_day" ? "few" : "all";
    var nightDiaper = st !== "no_diapers";
    var ml = m < 1 ? [60, 75, 90] : m < 3 ? [110, 120, 130] : m < 6 ? [150, 160, 180] : m < 12 ? [180, 200, 210] : [150, 180, 200];
    var milkN = 0, side = 0, dn = 0, pn = 0, fi = 0, sleeps = [], feeds = [], ev = [];
    function method(t) {
      var h = (t - midnight(t)) / H, late = h >= 19 || h < 6, o = [];
      if (breast) o.push("breast"); if (bottle) o.push("bottle"); if (cupMilk) o.push("cup");
      if (!o.length) return null; if (o.length === 1) return o[0];
      if (cv === "cup") return late || (h < 9 && breast) ? (breast ? "breast" : bottle ? "bottle" : "cup") : "cup";   // mostly cup; breast on waking and at bedtime, else the bedtime bottle
      if (late) return breast ? "breast" : bottle ? "bottle" : "cup";
      return o[(milkN) % o.length];
    }
    [-2, -1, 0].forEach(function (dk) {
      var d0 = midnight(now) + dk * DAY, U = d0 + up * H, B = d0 + bed * H, nextU = d0 + DAY + up * H;
      // the night that starts this evening, split by night wake-ups (each with a feed, and a diaper for the youngest)
      var n = wakes + 1, seg = (nextU - B) / n;
      for (var w = 0; w < n; w++) {
        var s = B + w * seg + (w ? 25 * M : 0), e = B + (w + 1) * seg; sleeps.push([s, e, "Night sleep"]);
        if (w < n - 1) { feeds.push(e + 3 * M); if (m < 6 && nightDiaper) ev.push(["diaper", e + 20 * M]); }
      }
      // naps spread through the day
      var span = B - U;
      for (var i = 0; i < naps; i++) { var len = (napLen[0] + (napLen[1] - napLen[0]) * wob(i)) * H, mid = naps === 1 ? d0 + 13.1 * H : U + span * (i + 1) / (naps + 1); sleeps.push([mid - len / 2, mid + len / 2, "Nap"]); }
      // milk through the day
      if (m < 12) { var g = m < 1 ? 2.5 : m < 3 ? 3 : m < 6 ? 3.5 : m < 9 ? 4 : 4.5, t = U + 10 * M; for (; t < B - 0.4 * H; t += g * H) feeds.push(t); feeds.push(B - 15 * M); }
      else (m < 18 ? [up + 0.2, 15.5, bed - 0.3] : m < 24 ? [up + 0.2, bed - 0.3] : m < 36 || breast ? [up + 0.3, bed - 0.3] : [bed - 0.4]).forEach(function (h) { feeds.push(d0 + h * H); });
      // meals and drinks
      var meals = { 1: [[12.5, "Lunch"]], 2: [[8.5, "Breakfast"], [12.5, "Lunch"]], 3: [[8, "Breakfast"], [12.5, "Lunch"], [18.75, "Dinner"]], 5: [[8, "Breakfast"], [10.5, "Snack"], [12.75, "Lunch"], [16, "Snack"], [19, "Dinner"]] }[food] || [];
      meals.forEach(function (x) { ev.push(["meal", d0 + x[0] * H, x[1]]); });
      if (food >= 3) (m >= 12 ? [10.6, 16.1] : [12.6]).forEach(function (h) { ev.push(["drink", d0 + h * H]); });
      // diapers and potty, by the family's stage (day and night separately)
      if (dayDiapers === "all") for (var dd = U + 5 * M; dd < B; dd += dGap * H) ev.push(["diaper", dd]);
      else if (dayDiapers === "few") { ev.push(["diaper", U + 5 * M, "night"]); ev.push(["diaper", U + 6.5 * H]); }
      else if (nightDiaper) ev.push(["diaper", U + 5 * M, "night"]);
      for (var pi = 0; pi < potN; pi++) ev.push(["potty", U + 0.5 * H + (span - H) * pi / Math.max(1, potN - 1) + (pi % 2) * 10 * M]);
      ev.push(["bath", m < 1 ? d0 + 11 * H : d0 + 19.25 * H]);
      (m < 3 ? [[10.5, "Tummy time"], [16, "Talking"]] : m < 6 ? [[10.5, "Tummy time"], [17, "Reading"]] : m < 12 ? [[10, "Sensory play"], [17.2, "Reading"]] : m < 24 ? [[17, "Outdoor"], [19.6, "Reading"]] : [[11, "Play time"], [17, "Outdoor"]])
        .forEach(function (x) { ev.push(["activity", d0 + x[0] * H, x[1]]); });
    });
    sleeps.forEach(function (s) {
      if (!keep(s[0], s[1])) return;
      var mins = Math.round((s[1] - s[0]) / M);
      act(b, "sleep", s[2], "Duration: " + (mins >= 60 ? (Math.round(mins / 30) / 2) + " hours" : mins + " min"), s[0], { ended_at: iso(s[1]), data: { sleep_type: s[2] === "Nap" ? "nap" : "night" } });
    });
    // asleep right now (at 11:20 PM, or during a baby's afternoon nap): a running sleep timer, as a parent would have
    // started it, so Today says "asleep since …" instead of "awake for 9 hours"
    if (!JRflags.shiftDays) sleeps.forEach(function (s) { if (s[0] <= now - 10 * M && s[1] > now) act(b, "sleep", s[2], "", s[0], { in_progress: true, data: { sleep_type: s[2] === "Nap" ? "nap" : "night" } }); });
    feeds.sort(function (a, c) { return a - c; }).forEach(function (t) {
      sleeps.forEach(function (s) { if (s[2] === "Nap" && t > s[0] && t < s[1]) t = s[1] + 5 * M; });
      var how = method(t); milkN++;
      if (!how || !keep(t)) return;
      if (how === "breast") { side = 1 - side; act(b, "feeding", "Breastfeeding", dv(k, "breast.detail") === "simple" ? "" : "Side: " + (side ? "Left" : "Right") + " · Duration: " + [10, 15, 15, 20][milkN % 4] + " min", t); }
      else if (how === "cup") act(b, "feeding", "Cup", "Amount: " + [120, 150][milkN % 2] + " ml", t);
      else act(b, "feeding", m >= 12 ? "Bottle" : bottleTitle, "Amount: " + ml[milkN % 3] + " ml", t);
    });
    var tried = m < 12 ? foodsFor(b) : [];
    ev.sort(function (a, c) { return a[1] - c[1]; }).forEach(function (x) {
      if (!keep(x[1])) return;
      if (x[0] === "diaper") { dn++; act(b, "diaper", x[2] === "night" ? "Wet" : ["Wet", "Wet + poop", "Wet"][dn % 3], x[2] === "night" ? "Night diaper" : dn % 3 === 1 ? "Diaper colour: " + (m < 1 ? "Mustard" : m < 6 ? "Yellow" : "Brown") + " · Consistency: Soft" : "", x[1]); }
      else if (x[0] === "potty") {
        pn++; var T = st === "exploring" || st === "diaper_back" ? ["Tried, nothing", "Pee in potty"] : st === "both" ? ["Pee in potty", "Tried, nothing", "Pee in potty", "Poop in potty"] : st === "mostly_potty_day" ? ["Pee in potty", "Pee in potty", "Poop in potty", "Pee in potty", "Accident"] : ["Pee in potty", "Pee in potty", "Poop in potty", "Pee in potty", "Pee in potty", "Pee in potty"];
        act(b, "potty", T[pn % T.length], pn % 3 ? "Prompt: Asked by themselves" : "Prompt: We reminded", x[1]);
      }
      else if (x[0] === "bath") act(b, "bath", m < 1 ? "Sponge bath" : "Full bath", "", x[1]);
      else if (x[0] === "activity") act(b, "activity", x[2], "Duration: " + (m < 6 ? "10 min" : "30 min"), x[1]);
      else if (x[0] === "drink") act(b, "food", "Water / drink", "Water: " + (m >= 12 ? 100 : 30) + " ml", x[1], { data: { meal: "Water / drink", foods: [] } });
      else if (x[0] === "meal") {
        var foods = m < 12 ? (tried.length ? [tried[fi % tried.length]].concat(m >= 9 ? [tried[(fi + 3) % tried.length]] : []) : ["Ragi porridge"]) : TODDLER_FOODS[fi % TODDLER_FOODS.length];
        foods = foods.filter(function (f, j, a) { return a.indexOf(f) === j; }); fi++;
        act(b, "food", x[2], "Foods: " + foods.join(", ") + " · Amount: " + (m < 7 ? "A few spoons" : m < 12 ? "Half a bowl" : "Full bowl") + " · Liked: " + (fi % 3 ? "Loved it" : "Okay"), x[1], { data: { foods: foods, meal: x[2] } });
      }
    });
    // a little history before the last day and a half (what the family recorded the week before): potty tries once the
    // family started, and naps for a child who now has none (so the record shows naps existed)
    for (var hd = 2; hd <= 8; hd++) {
      var base = midnight(now) - hd * DAY;
      if (potN) for (var hp = 0; hp < Math.min(2, potN); hp++) act(b, "potty", hp ? "Tried, nothing" : "Pee in potty", "", base + (10 + hp * 6) * H);
      if (nv === "no" && hd >= 6) act(b, "sleep", "Nap", "Duration: 1 hours", base + 13.5 * H, { ended_at: iso(base + 14.5 * H), data: { sleep_type: "nap" } });
    }
  }

  if (cfg.journey) journeyFamily(cfg.journey);
  else kids.forEach(function (b, i) {
    seedN = 7 + i * 13;
    growth(b); firstTastes(b); dayLog(b); rollFoods(b);
    var ap = health(b, i); routines(b, ap); memories(b);
  });
  // A health temperature reading only where a scenario asks for one (none by default: no fever alert on Today).
  hooks();

  // ---------- after the app opens: go to the scenario's first screen; offline / review helpers ----------
  function hooks() {
    window.__reviewOffline = function (off) {
      try { Object.defineProperty(navigator, "onLine", { configurable: true, get: function () { return !off; } }); } catch (e) {}
      window.dispatchEvent(new Event(off ? "offline" : "online"));
      var pill = document.getElementById("rv-pill");
      if (!pill) { pill = document.createElement("button"); pill.id = "rv-pill"; pill.type = "button";
        pill.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 112px);z-index:99999;font:600 12px/1 system-ui,sans-serif;padding:7px 12px;border-radius:99px;border:1px solid rgba(0,0,0,.15);background:#FBEFC9;color:#3B2A12;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer";
        pill.onclick = function () { window.__reviewOffline(navigator.onLine !== false); }; document.body.appendChild(pill); }
      pill.textContent = off ? "Review: phone offline · tap to reconnect" : "Review: online · tap to go offline";
    };
    // "Access narrowed to one child": a pill that plays the owner's change (see narrowAccess)
    window.__reviewNarrowPill = function () {
      if (!window.__reviewNarrow || document.getElementById("rv-pill")) return;
      var pill = document.createElement("button"); pill.id = "rv-pill"; pill.type = "button";
      pill.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 112px);z-index:99999;font:600 12px/1.2 system-ui,sans-serif;padding:8px 12px;border-radius:99px;border:1px solid rgba(0,0,0,.15);background:#FBEFC9;color:#3B2A12;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer;max-width:92vw";
      pill.textContent = "Review: Diksha narrows Sunita's access to Anaya · tap"; pill.onclick = function () { window.__reviewNarrow(); };
      document.body.appendChild(pill);
    };
    // the "Next up" pane: Today, scrolled to Next up (after Today's refresh has painted)
    window.__reviewScrollNext = function () {
      var go2 = function () { var l = document.querySelector(".next-list") || document.querySelector(".extras"); if (!l) return false;
        var h = l.previousElementSibling && l.previousElementSibling.classList.contains("section-head") ? l.previousElementSibling : l; h.scrollIntoView({ block: "start" }); return true; };
      setTimeout(go2, 300); setTimeout(go2, 1200);
    };
    var start = R.start, tries = 0;
    if (!start) return;
    var t = setInterval(function () {
      tries++;
      var ready = false;
      try { ready = typeof baby !== "undefined" && baby && document.querySelector("#app .shell") && typeof go === "function"; } catch (e) {}   // eslint-disable-line no-undef
      if (ready || tries > 150) {
        clearInterval(t);
        if (ready) setTimeout(function () { try { (new Function(start))(); window.__reviewStarted = true; } catch (e) { console.warn("review start:", e); } }, 350);
      }
    }, 100);
  }
})();
