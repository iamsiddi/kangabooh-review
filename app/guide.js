/* Kangabooh · built-in baby-care guide.
   Free, private and offline answers to common questions, used by Ask AI when the AI is off
   or unavailable. Plain, general guidance drawn from WHO, Indian Academy of Pediatrics and
   American Academy of Pediatrics advice. It never gives medicine doses. */
(function (root) {
  // keys: words that point to an entry (lower case; Hinglish included). w = extra weight for strong words.
  // ages: [fromMonths, toMonths] the entry fits best (optional). stat: today's numbers to add from the logs.
  const E = [
    { id: "wet-diapers", q: "How many wet diapers should there be?", keys: ["wet", "diaper", "diapers", "nappy", "pee", "urine", "susu", "peshab", "dehydrat"], w: ["wet", "susu", "peshab"], stat: "diapers",
      a: "From about day 5–6, a baby who is feeding well usually has **at least 6 wet diapers a day**, with pale yellow pee.\n- Fewer wet diapers, dark yellow pee, a dry mouth, no tears or a sunken soft spot can mean dehydration.\n- In the first few days there are fewer, and they increase each day.\nIf there are fewer than 4 wet diapers in 24 hours, or the baby seems very sleepy or floppy, see a doctor the same day." },
    { id: "feeds-newborn", q: "How often should a newborn feed?", ages: [0, 3], keys: ["feed", "feeds", "feeding", "often", "times", "pattern", "normal", "hungry", "doodh", "milk", "breastfeed", "how many"], w: ["feed", "feeding", "pattern", "doodh"], stat: "feeds",
      a: "Newborns usually feed **8–12 times in 24 hours**, about every 2–3 hours, including at night. Feeds can bunch together in the evening (cluster feeding), which is normal.\n- Feed on hunger cues: rooting, hands to mouth, lip smacking. Crying is a late sign.\n- Good signs: 6+ wet diapers a day after day 5, regular poops, and steady weight gain.\nIf feeds are very short and weak, or the baby is hard to wake for feeds, talk to your paediatrician." },
    { id: "feeds-older", q: "How often should my baby feed now?", ages: [3, 12], keys: ["feed", "feeds", "feeding", "often", "times", "pattern", "normal", "doodh", "milk", "bottle", "how many"], w: ["feed", "feeding", "pattern", "doodh"], stat: "feeds",
      a: "From about 3–6 months, most babies feed **every 3–4 hours**, and many need fewer night feeds as they grow. After solids start around 6 months, milk is still the main food until about 1 year.\n- Let your baby lead: hungry babies feed eagerly, full babies turn away or slow down.\n- Steady weight gain and plenty of wet diapers matter more than exact numbers." },
    { id: "formula-amount", q: "How much formula or bottle milk?", keys: ["formula", "bottle", "ml", "ounce", "oz", "how much", "amount", "quantity"], w: ["formula", "ml", "amount"],
      a: "Amounts change with age and weight, so follow the guide on your formula tin and your paediatrician's advice.\n- Newborns take small amounts often; amounts grow over the first weeks.\n- Watch your baby, not just the bottle: stop when they turn away, slow down or fall asleep.\n- Never add extra powder or water to a feed than the tin says. Making it stronger or weaker can harm a baby." },
    { id: "formula-prep", q: "How do I prepare formula and clean bottles?", keys: ["prepare", "make", "formula", "sterilise", "sterilize", "clean", "bottle", "boil", "wash"], w: ["prepare", "sterilise", "sterilize", "boil"],
      a: "- Wash hands. Wash bottles and teats in hot soapy water, then sterilise them (boil or steam) until at least 12 months.\n- Use freshly boiled water, follow the tin exactly for water and scoops, and cool the bottle before feeding.\n- Test a few drops on your inner wrist: it should feel warm, not hot.\n- Throw away any milk left after a feed, and any made-up formula not used within 2 hours." },
    { id: "breastfeeding", q: "Breastfeeding tips and latch", keys: ["breastfeed", "breastfeeding", "latch", "nipple", "sore", "supply", "breast", "doodh"], w: ["latch", "nipple", "supply"],
      a: "- A good latch: baby's mouth wide open, more of the dark area under the chin taken in, lips turned out, chin touching the breast.\n- Sore, cracked nipples usually mean the latch needs adjusting. Break suction with a clean finger and try again.\n- Supply grows with demand: frequent feeds and skin-to-skin help. Drink water and rest when you can.\nA lactation counsellor or your doctor can help in person; it's very common to need support." },
    { id: "expressed-milk", q: "How long can expressed breast milk be stored?", keys: ["expressed", "pumped", "pump", "store", "storage", "fridge", "freezer", "freeze", "breast milk"], w: ["expressed", "pumped", "store", "storage", "freeze"],
      a: "General storage guidance for healthy babies:\n- **Room temperature:** up to 4 hours.\n- **Fridge:** up to 4 days, at the back, not in the door.\n- **Freezer:** best within about 6 months.\nThaw in the fridge or under warm water, never in a microwave. Use thawed milk within 24 hours and don't refreeze it." },
    { id: "burping", q: "How do I burp my baby?", keys: ["burp", "burping", "dakar", "gas", "wind"], w: ["burp", "burping", "dakar"],
      a: "Burp during a pause in the feed and at the end.\n- Hold baby upright against your shoulder, or sit them on your lap supporting the chin, and gently pat or rub the back.\n- A couple of minutes is enough; not every feed brings up a burp.\nBottle-fed babies often swallow more air, so burping halfway through helps." },
    { id: "gas-colic", q: "How can I help with gas and colic?", keys: ["gas", "colic", "crying", "cry", "fussy", "rona", "pet dard", "stomach", "evening", "inconsolable", "cries", "crying for hours", "every evening"], w: ["colic", "gas", "pet dard", "cries"], strong: ["every evening", "for hours", "colic"],
      a: "Colic is long bouts of crying in a healthy baby, often in the evening. It usually peaks around 6 weeks and eases by 3–4 months.\n- Try: holding baby upright after feeds, burping, gentle tummy massage, bicycling the legs, a warm bath, rocking, white noise.\n- Check the basics: hunger, a wet diaper, too hot or cold.\n- It's okay to put baby down safely and take a few minutes for yourself.\nSee a doctor if the crying sounds different or high-pitched, or comes with fever, vomiting, poor feeding or blood in the poop." },
    { id: "spit-up", q: "Is spitting up normal?", keys: ["spit", "spitting", "spit up", "posset", "reflux", "milk comes out", "ulti", "vomit"], w: ["spit", "spitting", "reflux"],
      a: "Small spit-ups after feeds are very common and usually peak around 4 months, then ease. If baby is happy and gaining weight, it's usually nothing to worry about.\n- Keep baby upright for 15–20 minutes after feeds and avoid overfeeding.\nSee a doctor if vomiting is forceful (projectile), green or bloody, if baby is not gaining weight, or seems in pain." },
    { id: "vomiting", q: "My baby is vomiting", keys: ["vomit", "vomiting", "ulti", "throw up", "throwing up"], w: ["vomit", "vomiting", "ulti"],
      a: "Keep offering small, frequent feeds and watch for dehydration (fewer wet diapers, dry mouth, no tears).\n**Get medical help straight away** if vomit is green or bloody, vomiting is forceful and repeated, the baby is under 3 months, very sleepy or floppy, has a swollen tummy, or can't keep any fluids down." },
    { id: "diarrhoea", q: "Loose motions or diarrhoea", keys: ["diarrhoea", "diarrhea", "loose", "motion", "motions", "dast", "watery", "stool"], w: ["diarrhoea", "diarrhea", "loose", "dast"],
      a: "Keep breastfeeding or giving usual milk, and offer feeds more often. ORS (oral rehydration solution) helps prevent dehydration; ask your doctor how much to give for your baby's age.\n**See a doctor the same day** if your baby is under 6 months, has blood in the poop, fewer wet diapers, a dry mouth, sunken eyes, high fever, or is unusually sleepy." },
    { id: "constipation", q: "Is my baby constipated?", keys: ["constipat", "poop", "potty", "hard", "strain", "straining", "no poop", "kabz", "stool", "pooped", "days without", "hasn't pooped", "not pooped"], w: ["constipat", "kabz", "strain"], strong: ["pooped", "hasn't pooped", "not pooped", "kabz", "constipat"],
      a: "Breastfed babies can go several days without pooping and still be fine if the poop is soft when it comes. Straining and going red in the face is normal too.\nConstipation means hard, dry, pellet-like poop that's painful to pass.\n- After 6 months: offer water with meals and fibre-rich foods like pear, papaya, prunes and peas.\nSee a doctor if there's blood, a swollen tummy, vomiting, or it lasts more than a few days." },
    { id: "poop-colour", q: "What colour should baby poop be?", keys: ["colour", "color", "green", "yellow", "black", "white", "red", "poop", "stool", "potty"], w: ["colour", "color"], strong: ["green poop", "yellow poop", "black poop", "white poop", "grey poop", "red poop", "poop colour", "poop color", "stool colour", "stool color"],
      a: "Normal colours: **mustard yellow, green or brown**, and seedy for breastfed babies. The first days' poop is black and sticky (meconium).\nSee a doctor promptly for **white, grey or pale clay-coloured** poop, **red** or **black** poop after the first days, or poop with blood or mucus." },
    { id: "fever", q: "When should I worry about a fever?", keys: ["fever", "temperature", "temp", "hot", "bukhar", "taap", "38", "100"], w: ["fever", "bukhar", "temperature"],
      a: "A fever is a temperature of **38°C (100.4°F) or higher**.\n- **Under 3 months:** any fever needs a doctor straight away, even if the baby seems well.\n- **3–6 months:** call your doctor for 38.9°C (102°F) or higher, or any fever lasting more than a day.\n- **Any age:** get help urgently if your baby is very sleepy or floppy, has trouble breathing, a rash that doesn't fade when pressed, a seizure, or isn't feeding.\nKeep your baby lightly dressed and offer feeds often. Ask your doctor before giving any fever medicine." },
    { id: "breathing", q: "Trouble breathing or noisy breathing", keys: ["breath", "breathing", "saans", "wheeze", "wheezing", "fast breathing", "blue", "grunting", "chest"], w: ["breathing", "saans", "blue", "grunting"],
      a: "Some noisy breathing and sneezing is normal in newborns (small noses).\n**Get help now (call 112 / 108)** if your baby is breathing very fast, the skin pulls in between the ribs or under the neck, they grunt with each breath, their lips or face look blue or grey, or they pause breathing for more than 10 seconds." },
    { id: "cold-cough", q: "Cold, blocked nose or cough", keys: ["cold", "cough", "khansi", "nose", "blocked", "runny", "sneez", "zukaam", "congestion"], w: ["cough", "cold", "zukaam", "khansi"],
      a: "Colds are common and usually get better in 7–10 days.\n- Saline nose drops and gentle suction before feeds help with a blocked nose.\n- Keep up feeds; smaller, more frequent feeds are easier.\n- Don't give cough or cold medicines to young children unless your doctor prescribes them.\nSee a doctor if your baby is under 3 months with a fever, breathing fast or with effort, feeding poorly, or the cough lasts more than 2 weeks." },
    { id: "jaundice", q: "Yellow skin (jaundice)", keys: ["jaundice", "yellow", "piliya", "bilirubin", "eyes yellow", "skin", "yellow eyes", "yellow skin"], w: ["jaundice", "piliya", "bilirubin", "yellow"], strong: ["yellow eyes", "yellow skin", "jaundice", "piliya"],
      a: "Mild jaundice is common in the first week and usually fades by 2 weeks.\n- Frequent feeds help clear it.\nSee a doctor promptly if yellowing appears in the **first 24 hours**, spreads to the tummy, arms or legs, lasts beyond 2 weeks, or if your baby is very sleepy, not feeding well, or has pale poop or dark urine." },
    { id: "sleep-amount", q: "How much should a baby sleep?", keys: ["sleep", "sleeping", "neend", "nap", "naps", "hours", "how much", "how long", "sona"], w: ["sleep", "neend", "naps", "sona"], stat: "sleep",
      a: "Typical total sleep in 24 hours, naps included:\n- **Newborn to 3 months:** about 14–17 hours, in short stretches.\n- **4–12 months:** about 12–16 hours.\n- **1–2 years:** about 11–14 hours.\n- **3–5 years:** about 10–13 hours.\nEvery baby is different. A baby who is feeding well, growing and alert when awake is usually getting enough." },
    { id: "sleep-tips", q: "How can I help my baby sleep better?", keys: ["sleep", "settle", "won't sleep", "wont sleep", "night", "wake", "waking", "neend", "routine", "bedtime", "sona", "uth", "raat", "baar baar", "not sleeping"], w: ["settle", "routine", "bedtime", "waking", "uth", "not sleeping"], strong: ["neend nahi", "nahi aati", "nahi aa rahi", "won't sleep", "wont sleep", "not sleeping", "can't sleep", "cant sleep", "trouble sleeping", "fight sleep", "settle"],
      a: "- Keep a short, calm bedtime routine: bath or wipe, feed, a song, then into bed.\n- Days bright and busy, nights dark and quiet; keep night feeds low-light and boring.\n- From a few months old, try putting your baby down drowsy but awake.\n- Watch for tired signs (yawning, rubbing eyes, staring) and start settling then.\nThe Sounds tab has white noise and lullabies that help many babies settle." },
    { id: "safe-sleep", q: "How do I make sleep safe?", keys: ["safe", "safely", "back", "tummy", "pillow", "bed", "sids", "cot", "crib", "sleep position", "co-sleep", "cosleep"], w: ["safe", "sids", "pillow", "position"], strong: ["on tummy", "on her tummy", "on his tummy", "on her back", "on his back", "sleep position", "sids", "pillow"],
      a: "- Always put your baby to sleep **on their back**, for naps and at night.\n- Use a firm, flat mattress with a fitted sheet. No pillows, quilts, bumpers or soft toys.\n- Keep baby in their own sleep space in your room for at least the first 6 months.\n- Don't let them get too hot, and keep the face and head uncovered.\n- Don't smoke around your baby." },
    { id: "sleep-regression", q: "Why is my baby suddenly waking more?", keys: ["regression", "suddenly", "waking", "wakes", "more", "night", "4 month", "four month"], w: ["regression", "suddenly"],
      a: "Many babies wake more often around 4 months, and again around 8–10 months, as their sleep patterns mature or they learn new skills. Growth spurts, teething and illness can do the same.\n- Keep your routine steady; these phases usually pass in 2–6 weeks.\nSee a doctor if the waking comes with fever, ear pulling, breathing trouble or poor feeding." },
    { id: "tummy-time", q: "How much tummy time?", keys: ["tummy", "tummy time", "neck", "head control", "pet ke bal", "crawl"], w: ["tummy", "tummy time"],
      a: "Start from the first days, while your baby is awake and you're watching.\n- A few minutes, several times a day, building up to **15–30 minutes in total a day by about 7 weeks**.\n- On your chest counts! Get down at eye level, use a mirror or a toy.\nIt strengthens the neck and back and helps prevent a flat head." },
    { id: "solids-start", q: "When and how do I start solid food?", keys: ["solid", "solids", "start", "weaning", "food", "khana", "cereal", "first food", "6 months", "six months", "khichdi", "meal", "meals", "toddler food", "eat", "eating", "healthy", "recipe", "recipes", "diet"], w: ["solid", "solids", "weaning", "first food", "meal", "meals", "recipe", "diet"], ages: [3, 14],
      a: "Start solids at **around 6 months**, when your baby can sit with support, hold their head steady, and shows interest in food.\n- Begin with soft mashed foods: dal water then mashed dal, rice, khichdi, ragi, mashed banana, vegetables.\n- Include iron-rich foods (dal, ragi, egg, meat) early.\n- Offer one new food at a time and wait 2–3 days before the next, to spot any reaction.\n- No salt or sugar, and **no honey before 1 year**. Milk stays the main food until about 1 year." },
    { id: "allergy", q: "Food allergy or reaction signs", keys: ["allergy", "allergic", "reaction", "rash", "swelling", "egg", "peanut", "hives", "swollen"], w: ["allergy", "allergic", "reaction", "hives", "swollen"], strong: ["swollen lips", "swollen face", "after egg", "after peanut", "allergic"],
      a: "Signs of a food reaction: hives or rash, swelling of the lips or face, vomiting, or diarrhoea soon after a food.\n**Call 112 / 108 straight away** for swelling of the face or tongue, trouble breathing, or a floppy, pale baby.\nFor milder reactions, stop that food and talk to your doctor. You can mark a food \"avoid\" in Routine › History › Food.\nCommon allergens like egg and peanut (smooth paste, never whole nuts) can usually be introduced around 6 months; ask your doctor first if your baby has severe eczema or a known allergy." },
    { id: "choking", q: "Which foods can cause choking?", keys: ["choke", "choking", "gag", "gagging", "nuts", "grapes", "popcorn", "safe food"], w: ["choke", "choking", "gag"],
      a: "Gagging is normal while learning to eat; choking is silent and needs help.\n- Avoid whole nuts, popcorn, hard raw vegetables, and whole grapes or cherry tomatoes (cut them lengthwise into quarters).\n- Always seat your baby upright and stay with them while they eat.\nLearning infant first aid (back blows and chest thrusts) is worth doing for every parent." },
    { id: "water", q: "Can I give my baby water?", keys: ["water", "paani", "pani", "drink", "juice"], w: ["water", "paani", "pani"],
      a: "- **Under 6 months:** no water is needed, even in hot weather. Breast milk or formula is enough; offer extra feeds instead.\n- **From 6 months:** small sips of water from a cup with meals.\n- Avoid fruit juice before 1 year; whole fruit is better." },
    { id: "cows-milk", q: "When can my baby have cow's milk?", keys: ["cow", "cows", "cow's", "milk", "buffalo", "dairy", "curd", "dahi", "paneer"], w: ["cow", "cows", "buffalo"],
      a: "- Cow's or buffalo milk as a **main drink: from 12 months**.\n- Small amounts in cooking, and curd (dahi) or paneer, are fine from about 6 months.\n- After 1 year, toddlers usually need about 2 cups of milk a day; too much milk can fill them up and lower iron." },
    { id: "honey", q: "Can my baby have honey?", keys: ["honey", "shahad", "madhu", "ghutti", "janam ghutti"], w: ["honey", "shahad", "ghutti"], strong: ["honey", "shahad", "ghutti"],
      a: "**No honey before 1 year**, including in ghutti or on a pacifier. It can cause infant botulism, a serious illness. After the first birthday, honey is fine." },
    { id: "teething", q: "Teething: what helps?", keys: ["teeth", "teething", "tooth", "daant", "gums", "drool", "biting"], w: ["teething", "teeth", "daant"],
      a: "First teeth usually appear between **4 and 7 months**, but anywhere from 3 to 12 months is normal.\n- Help: a clean chilled (not frozen) teething ring, gently rubbing the gums with a clean finger, wiping drool to protect the skin.\n- Avoid teething gels with numbing medicine and amber or beaded necklaces (choking risk).\nTeething can cause fussiness and a slightly raised temperature, but not a high fever. A fever of 38°C or more is likely something else." },
    { id: "brushing", q: "When should I start brushing teeth?", keys: ["brush", "brushing", "toothpaste", "teeth", "cavity", "daant"], w: ["brush", "brushing", "toothpaste"],
      a: "- Before teeth: wipe the gums with a clean soft cloth.\n- **From the first tooth:** brush twice a day with a soft baby brush and a **rice-grain sized smear** of fluoride toothpaste.\n- **From 3 years:** a pea-sized amount.\n- Avoid putting your baby to bed with a bottle of milk; it can cause tooth decay." },
    { id: "diaper-rash", q: "How do I treat diaper rash?", keys: ["rash", "diaper rash", "nappy rash", "red bottom", "redness", "chafing"], w: ["diaper rash", "nappy rash"], strong: ["bottom", "diaper rash", "nappy rash", "diaper area"],
      a: "- Change diapers often and let the skin air-dry; some diaper-free time helps a lot.\n- Clean with water or gentle fragrance-free wipes, pat dry.\n- Apply a thick layer of zinc oxide barrier cream at each change.\nSee a doctor if it has blisters, pus, bright red spots spreading out, doesn't improve in 2–3 days, or comes with fever." },
    { id: "skin-rash", q: "My baby has a rash", keys: ["rash", "spots", "dane", "skin", "red spots", "pimples", "acne", "eczema", "dry skin"], w: ["rash", "spots", "eczema"],
      a: "Many newborn rashes are harmless (baby acne, milia, heat rash).\n**Press a glass firmly on the rash:** if the spots **don't fade**, call 112 / 108 straight away, especially with fever.\nSee a doctor if the rash is blistering, spreading quickly, with fever, or if your baby seems unwell. For dry, itchy patches (eczema), fragrance-free moisturiser twice a day often helps." },
    { id: "cradle-cap", q: "Flaky scalp (cradle cap)", keys: ["cradle cap", "scalp", "flaky", "dandruff", "crust", "head skin"], w: ["cradle cap", "scalp", "flaky"],
      a: "Cradle cap (yellow, greasy, flaky patches) is common and harmless, and usually clears in a few months.\n- Gently massage a little coconut or baby oil into the scalp, leave for a while, then wash and softly brush the flakes away.\n- Don't pick at it.\nSee a doctor if it spreads, looks inflamed, or bleeds." },
    { id: "bath", q: "How often should I bathe my baby?", keys: ["bath", "bathe", "nahana", "nahlana", "wash", "cord", "stump", "massage", "oil"], w: ["bath", "bathe", "nahana", "nahlana"],
      a: "- **Until the cord stump falls off** (1–3 weeks): sponge baths; keep the stump clean and dry.\n- After that, **2–3 baths a week** is enough for a young baby; daily is fine if your baby enjoys it.\n- Use warm, not hot, water (test with your elbow), mild fragrance-free soap, and never leave your baby alone in water, even for a second.\nA gentle oil massage before the bath is a lovely routine; avoid oil in the nose or ears." },
    { id: "nails", q: "How do I cut my baby's nails?", keys: ["nail", "nails", "nakhun", "scratch", "scratching"], w: ["nail", "nails", "nakhun"],
      a: "- Use baby nail clippers or a soft file, ideally while your baby is asleep or feeding.\n- Press the finger pad away from the nail and cut straight across; file sharp edges.\n- In the first weeks, filing is often easier than cutting. Mittens help stop scratching." },
    { id: "growth", q: "Is my baby gaining enough weight?", keys: ["weight", "wazan", "gain", "growth", "grow", "kg", "thin", "percentile", "height", "length"], w: ["weight", "wazan", "gain", "percentile"],
      a: "Most babies lose a little weight in the first days and **regain their birth weight by about 2 weeks**. After that, steady gain along their own growth curve matters more than any one number.\n- See the WHO charts in Growth › Growth & stats: following a curve (whatever the percentile) is the goal.\nTalk to your paediatrician if your baby drops across two percentile lines, isn't back to birth weight by 2–3 weeks, or has few wet diapers." },
    { id: "growth-spurt", q: "Why is my baby suddenly hungrier?", keys: ["growth spurt", "spurt", "hungrier", "more hungry", "suddenly hungry", "cluster", "always hungry"], w: ["spurt", "cluster", "hungrier"],
      a: "Babies often have growth spurts around **2–3 weeks, 6 weeks, 3 months and 6 months**. For a few days they may feed much more often and be fussier.\n- Follow your baby's lead; frequent feeding builds breast milk supply.\n- It usually settles within 2–4 days." },
    { id: "vaccines", q: "Vaccines: what to expect", keys: ["vaccine", "vaccines", "vaccination", "teeka", "tika", "injection", "shot", "immunisation", "immunization"], w: ["vaccine", "vaccination", "teeka", "tika"],
      a: "Follow your paediatrician's schedule (in India, the IAP schedule). The Health › Vaccines tab tracks what's due.\n- Afterwards, mild fever, fussiness, sleepiness and a sore spot are common for 1–2 days.\n- Extra cuddles and feeds help. Ask your doctor before giving any fever medicine.\nSee a doctor for a high fever, crying that won't stop for 3+ hours, swelling that keeps growing, or an unusual reaction." },
    { id: "milestones", q: "Is my baby developing normally?", keys: ["milestone", "milestones", "develop", "development", "delay", "late", "sit", "crawl", "walk", "roll", "normal", "crawling", "sitting", "walking", "rolling"], w: ["milestone", "milestones", "development", "delay", "crawl", "sit", "walk", "roll"],
      a: "Every child develops at their own pace, and a range is normal. Growth › Milestones shows what most children do around each age.\nTalk to your paediatrician if your baby **loses a skill** they had, or for example isn't smiling by 3 months, isn't sitting by 9 months, isn't walking by 18 months, or doesn't respond to sounds or their name. Early help works best, so it's always fine to ask." },
    { id: "talking", q: "When will my baby talk?", keys: ["talk", "talking", "speech", "words", "word", "speak", "bolna", "babble", "language"], w: ["talk", "talking", "speech", "bolna"],
      a: "- **Around 2–4 months:** cooing. **6–9 months:** babbling (\"bababa\").\n- **Around 12 months:** first words like \"mama\" or \"dada\".\n- **Around 2 years:** putting two words together.\nHelp by talking, singing and reading together every day, and naming things around you. Talk to your doctor if there's no babbling by 9–12 months, no words by 16 months, or any loss of words." },
    { id: "screen-time", q: "How much screen time is okay?", keys: ["screen", "tv", "phone", "mobile", "cartoon", "video", "youtube", "tablet"], w: ["screen", "tv", "mobile", "cartoon"],
      a: "- **Under 2 years:** avoid screens, except video calls with family.\n- **2–5 years:** no more than **1 hour a day**, ideally watched together.\nTalking, reading, playing and outdoor time help brains grow far more. Keep screens out of meals and the hour before bed." },
    { id: "potty-training", q: "When do I start potty training?", keys: ["potty", "toilet", "potty training", "toilet training", "diaper free"], w: ["potty", "toilet"], ages: [12, 72],
      a: "Most children are ready **between 18 months and 3 years**. Look for readiness: staying dry for 2 hours, telling you they need to go, interest in the toilet, and being able to pull pants down.\n- Use a potty after meals and before bath; keep it relaxed with lots of praise.\n- Times when it lands outside the potty are normal. Never punish them.\nYou can track tries and successes with the Potty log." },
    { id: "tantrums", q: "How do I handle tantrums?", keys: ["tantrum", "tantrums", "angry", "anger", "zid", "ziddi", "behaviour", "behavior", "hitting", "biting"], w: ["tantrum", "tantrums", "zid", "ziddi"],
      a: "Tantrums are a normal part of being 1–4 years old: big feelings and few words.\n- Stay calm and close; keep them safe. Name the feeling: \"You're upset because…\"\n- Don't give in to the demand, but offer simple choices before trouble starts.\n- Praise calm behaviour, and keep routines for sleep and meals; tired and hungry make tantrums worse." },
    { id: "crying", q: "My baby won't stop crying", keys: ["crying", "cry", "rona", "won't stop", "wont stop", "inconsolable", "soothe", "calm"], w: ["crying", "rona", "soothe"],
      a: "Check the basics: hunger, a wet diaper, too hot or cold, wind, tiredness.\nThen try: swaddling (young babies), holding on their side or tummy in your arms, shushing or white noise, gentle swinging or rocking, or letting them suck.\nIf you feel overwhelmed, put your baby down somewhere safe and take a few minutes. **Never shake a baby.** See a doctor if crying is high-pitched, unusual, or comes with fever, vomiting or poor feeding." },
    { id: "hiccups", q: "Are hiccups normal?", keys: ["hiccup", "hiccups", "hichki"], w: ["hiccup", "hiccups", "hichki"],
      a: "Yes. Hiccups are very common in babies and don't bother them. They usually stop on their own within a few minutes; a short feed or burp can help. No need for water or home remedies." },
    { id: "car-travel", q: "Travelling with a baby", keys: ["car", "car seat", "travel", "trip", "journey", "flight", "train"], w: ["car seat", "travel", "flight"],
      a: "- In a car, always use a **rear-facing infant car seat** in the back seat, never a lap.\n- On flights, feeding during take-off and landing helps with ear pressure.\n- Pack extra diapers, clothes, feeds, and any medicines your doctor has prescribed. Keep to your baby's routine where you can." },
    { id: "parent-wellbeing", q: "I'm exhausted or feeling low", keys: ["tired", "exhausted", "sad", "low", "depressed", "depression", "anxious", "anxiety", "crying myself", "overwhelmed", "can't cope", "cant cope", "stress"], w: ["depressed", "depression", "overwhelmed", "exhausted", "anxious"],
      a: "You're not alone. Looking after a baby is exhausting, and feeling low or anxious is very common after birth.\n- Share night duties, sleep when the baby sleeps when you can, and accept help.\n- If low mood, worry or tearfulness lasts more than 2 weeks, or you feel you can't cope, talk to your doctor. Postnatal depression is common and treatable.\n- In India, **Tele-MANAS (14416)** offers free mental health support any time.\nIf you ever think about harming yourself or your baby, call **112** now." },
  ];

  // [id, English / romanised Hindi pattern, Devanagari Hindi pattern, message]. The id names the urgent line in
  // public/i18n/assistant.js (assistant_urgent_<id>), so the app can show it in Hindi; the English text is the source.
  // Devanagari has no \b word boundary in JavaScript regexes, so the Hindi patterns match word stems.
  const RED_FLAGS = [
    // audit v3 C-02: everyday English phrasings ("can't breathe", "trouble/difficulty breathing", "lips are blue", ribs pulling in)
    ["breathing", /\b(not|isn'?t|stopped|no) breath|turn(ed|ing)? blue|blue lips|grey lips|gasping|\b(can'?t|cant|cannot|can not|unable to) breath|\b(struggling|struggles|struggle|trouble|difficulty|difficult|hard|problem|problems|labou?red) (to |with |in |for )?breath|breathing (very|really|so) (fast|hard|quick)|(ribs|chest|belly)( are| is)? (pulling|sucking|caving|drawing) in|\b(lips|face|skin|mouth)( are| is| look| looks| looking| turned| turning| went| going| gone)+ (blue|grey|gray|purple|dusky)|\b(saa?ns|saa?nse|swaas) (nahi|nhi|nahin|ruk|band)|(saa?ns|saa?nse) lene me(in)? (dikkat|taklee?f|pareshani)|(honth|hoth|hont|honthh?) (neele|nile|neela|nila|kaale)|(neele|nile|neela|nila) (honth|hoth|hont)|neela pad|haanf|hanf/,
      /(साँस|सांस|श्वास)\s*(नहीं|नही|रुक|बंद)|(साँस|सांस)\s*लेने\s*में\s*(दिक्कत|तकलीफ़|तकलीफ|परेशानी)|(होंठ|होठ|ओंठ)\S*\s*(नीले|नीला|काले|स्लेटी)|(नीले|नीला)\s*(होंठ|होठ|ओंठ)|नीला\s*पड़|नीले\s*पड़|हाँफ|हांफ/,
      "Call 112 / 108 now if your baby is struggling to breathe, has blue or grey lips, or is gasping."],
    ["seizure", /seizure|fit\b|fits\b|jerking|convuls|daura|dauraa|mirgi|jhatke|jhatka/, /दौरा|दौरे|मिर्गी|झटके|झटका/,
      "A seizure (fit) needs emergency help: call 112 / 108."],
    ["floppy", /unconscious|won'?t wake|not waking|(hard|difficult|impossible|struggl\w*|trouble) (to )?(wake|waking|rouse|rousing)|floppy|limp|unresponsive|(jagana|jagane|uthana|uthane) (mushkil|muskil)|(mushkil|muskil) se (jaag|jag|uth)|\b(not|isn'?t|won'?t|doesn'?t|didn'?t|is not|does not) (responding|respond|reacting|react)\b|no response|behosh|bahut sust|sust pad|(uth|jaag|jag) (nahi|nhi|nahin) (raha|rahi|pa)|(nahi|nhi|nahin) (uth|jaag|jag) (raha|rahi)|dheela pad|dheeli pad/,
      /बेहोश|(जगाना|जगाने|उठाना|उठाने)\S*\s*(बहुत\s*)?मुश्किल|मुश्किल\s*से\s*(जाग|उठ)|(उठ|जाग)\s*(नहीं|नही)\s*(रहा|रही|पा)|(नहीं|नही)\s*(उठ|जाग)\s*(रहा|रही)|ढीला\s*पड़|ढीली\s*पड़|बहुत\s*सुस्त|सुस्त\s*पड़/,
      "A baby who is floppy or very hard to wake needs emergency help: call 112 / 108."],
    ["rash", /(rash|spots).*(not fade|doesn'?t fade|glass)|(not fade|doesn'?t fade).*(rash|spots)|(daane|dane|chakatte).*(glass|gilas)/,
      /(दाने|चकत्ते|रैश).*(गिलास|फीके\s*नहीं|नहीं\s*मिट)/,
      "A rash that doesn't fade under a pressed glass needs emergency help: call 112 / 108."],
    ["swelling", /swollen (lips|face|tongue)|(lips|face|tongue).*swell|(honth|hoth|chehra|chehre|jeebh|jibh).*(sooj|suj)|(sooj|suj).*(honth|hoth|chehra|chehre|jeebh|jibh)/,
      /(होंठ|होठ|चेहरा|चेहरे|जीभ).*सूज|सूज.*(होंठ|होठ|चेहरा|चेहरे|जीभ)/,
      "Swelling of the face, lips or tongue can be a serious allergic reaction: call 112 / 108."],
    ["vomit", /(green|bloody|blood).*(vomit|ulti)|(vomit|ulti).*(green|blood)|(hari|hara|khoon|khun).*ulti|ulti.*(hari|hara|khoon|khun)/,
      /(हरी|हरा|खून|ख़ून).*(उल्टी|उलटी)|(उल्टी|उलटी).*(हरी|हरा|खून|ख़ून)/,
      "Green or bloody vomit needs a doctor urgently."],
    // audit v3 C-02, new meanings: these lines only say where to get help (no first-aid or medicine instructions; the
    // wording, the Hindi and the patterns are in the clinical review package, section I1)
    ["choking", /(\bis|was|keeps|kept|started|seems|baby|she|he|it'?s|getting|^) chok(ing|ed)\b|\bchok(ing|ed) on\b|gala (atak|atka|atki|phas|fas)|dum ghut/,
      /गला\s*(अटक|फँस|फंस)|दम\s*घुट|गले\s*में\s*(कुछ\s*)?(अटक|फँस|फंस)/,
      "If your baby is choking, call 112 / 108 now."],
    ["swallowed", /\bswallow(ed|s)?( a| an| the| some| my| his| her)? (coin|battery|button battery|batteries|magnet|object|toy|pin|stone|bead|marble|something|poison|bleach|detergent|chemical|kerosene|cleaner)|\bswallow(ed|s)?( a| an| the| some| my| his| her)? (medicine|medicines|medication|tablets?|pills?|syrup|capsules?|dettol|phenyl|harpic|savlon|antiseptic|acid)|\b(ate|eaten|drank|drunk|chewed)( a| an| some| the| my| his| her)? (battery|batteries|coin|magnet|poison|bleach|detergent|chemical|kerosene|cleaner|medicine|medicines|tablets?|pills?|syrup|capsules?|dettol|phenyl|harpic|savlon|antiseptic|acid)|(goli|tablet|dawa|dawai|dettol|phenyl) (kha|pee|pi|nigal) (li|liya|lee|gaya|gayi|gya)|\bpoison(ed|ing)?\b|nigal (liya|li|gaya|gayi|gya)|(sikka|battery|chumbak) (nigal|kha liya|kha li)/,
      /निगल|(सिक्का|सिक्के|बैटरी|चुंबक)\s*(खा|निगल)|गोली\S*\s*(खा|निगल)|(दवा|दवाई)\S*\s*(की\s*)?(गोली|शीशी)?\s*(खा|पी)\s*(ली|लिया|गया|गई)|(डेटॉल|फिनाइल|फ़िनाइल|हार्पिक)\s*(पी|खा)|ज़हर|जहर/,
      "If your baby has swallowed a battery, coin, magnet or anything that could be harmful, get emergency help now: call 112 / 108."],
    ["overdose", /double dose|overdos|too much (medicine|medication|paracetamol|calpol|crocin|syrup|drops|iron|ibuprofen|tablets?)|\b(gave|given|took|taken|had)( him| her| them| my baby| baby| the baby)? (two|2|an extra|extra|another|a second) doses?\b|\b(gave|given) (it |him |her |them )?twice\b|\b(gave|given|give)\b[^.?!]{0,40}\btwice\b|\btwice\b[^.?!]{0,20}\b(dose|doses|medicine)\b|\b\d+(\.\d+)? ?ml instead of\b|\binstead of \d+(\.\d+)? ?ml\b|\b(paracetamol|ibuprofen|calpol|crocin|meftal|combiflam|medicines?)\b[^.?!]{0,40}\b(together|at the same time|at once)\b|\bwrong dose\b|\bwrong (medicine|medication|syrup|drops)\b|(do|2) (baar|bar) (dawa|dawai|dava|khurak|dose)|galti se[^.?!]{0,20}(dawa|dawai|dava|dose)|(dawai|dawa|dava) (zyada|jyada|zyaada|jyaada|do baar|dobara)|(zyada|jyada|zyaada|jyaada) (dawai|dawa|dava)|double (dawai|dawa|khurak)/,
      /(दवा|दवाई|दवाइ)\S*\s*(ज़्यादा|ज्यादा|दो\s*बार|दोबारा)|दो\s*बार\s*(दवा|दवाई|खुराक|डोज़|डोज)|गलती\s*से[^।?!]{0,20}(दवा|दवाई|खुराक)|(ज़्यादा|ज्यादा)\s*(दवा|दवाई)|डबल\s*(डोज़|डोज|खुराक)|दोगुनी\s*खुराक|ओवरडोज/,
      "If your baby was given too much medicine or a double dose, get medical help now: call 112 / 108 or a poisons information helpline."],
    ["head_injury", /\b(hit|bumped|banged|bang|bump|hurt|injured|knocked)( his| her| their| the| its| baby'?s?)? head\b|\bhead (injury|injured|bump|hit)|\bfell (on|onto) (his |her |its |the |their )?head|\bfell (off|from) (the |a |his |her )?(bed|sofa|couch|table|chair|stairs|cot|crib|changing|bouncer|pram|high chair)|\bfell down (the )?stairs|(sir|sar) (pe|par|me|mein) chot|(bed|palang|sofa|upar|unchai|seedhi|sidhi) se gir|(sir|sar) ke bal gir/,
      /(सिर|सर)\s*(पर|पे|में)\s*चोट|(सिर|सर)\s*के\s*बल\s*गिर|(बिस्तर|पलंग|सोफ़े|सोफे|ऊँचाई|ऊंचाई|सीढ़ी|सीढ़ियों)\s*से\s*गिर/,
      "After a fall or a hit to the head, get your baby checked by a doctor now; call 112 / 108 if you're worried."],
    // MED-09: burns and scalds route ONLY to the existing general emergency line (assistant_urgent_emergency): no first-aid text
    ["emergency", /\bburn(t|ed|s|ing)?\b|\bscald(ed|s|ing)?\b|(jal|jala) (gaya|gayi|gya|gai|liya)|(garam|garm) (paani|pani|doodh|chai)[^.?!]{0,20}(gir|jal)/,
      /जल\s*(गया|गई|गयी)|जला\s*(लिया|ली)|(गरम|गर्म)\s*(पानी|दूध|चाय)[^।?!]{0,20}(गिर|जल)|झुलस/,
      "In an emergency call 112 / 108 or go to the nearest hospital."],
    ["soft_spot", /sunken (soft spot|fontanel|fontanelle|fontanel)|(soft spot|fontanel|fontanelle)( is| looks| seems| has)? (sunken|sunk|sinking|dipped|caved|gone in)|talu (dhans|dhas|bait|baith|andar)/,
      /(तालू|तालु)\s*(धँस|धंस|बैठ|अंदर)|धँसा\s*(हुआ\s*)?(तालू|तालु)/,
      "A sunken soft spot needs a doctor urgently."],
  ];
  const FEVER_UNDER3 = "A fever (38°C / 100.4°F or more) in a baby under 3 months needs a doctor straight away, even if they seem well.";
  // The English text of every urgent line, by id (the app shows assistant_urgent_<id> in the chosen language).
  const URGENT = Object.fromEntries([...RED_FLAGS.map(([id, , , msg]) => [id, msg]), ["fever_under3", FEVER_UNDER3]]);
  // An age named in the question ("my 6 week old", "2 महीने के बच्चे", "3 hafte ka baby"), in months, or null.
  // Only phrases that clearly describe the child count: "2 दिन का बुखार" (a fever of 2 days) is not an age.
  function statedAgeMonths(text) {
    const unit = u => /^(day|days|din|दिन)$/.test(u) ? 1 / 30.4375 : /^(week|weeks|hafte|hafta|हफ्ते|हफ़्ते|हफ्ता|हफ़्ता|सप्ताह)$/.test(u) ? 7 / 30.4375 : 1;
    const m = text.match(/ (\d{1,2}) (days?|weeks?|months?) old /)
      || text.match(/ (\d{1,2}) (din|hafte|hafta|mahine|mahina|month|months|week|weeks|days?|दिन|हफ्ते|हफ़्ते|हफ्ता|हफ़्ता|सप्ताह|महीने|महीना|माह) (ka|ki|ke|का|की|के) (baby|bachcha|bacha|bachche|bache|bachchi|bachi|beta|beti|munna|munni|बच्चा|बच्चे|बच्ची|बेबी|बेटा|बेटी|शिशु|मुन्ना|मुन्नी)/);
    return m ? Number(m[1]) * unit(m[2]) : null;
  }

  // Hindi keywords (Devanagari) per topic, so questions typed in Hindi find their answer; vowel signs (\p{M}) are kept.
  const HI = { "wet-diapers": ["गीले डायपर", "पेशाब", "सुसु"], "feeds-newborn": ["कितनी बार दूध", "दूध पिलाना", "स्तनपान"], "feeds-older": ["दूध कितनी बार"],
    "formula-amount": ["फ़ॉर्मूला", "फार्मूला", "कितना दूध", "बोतल"], "formula-prep": ["फ़ॉर्मूला कैसे बनाएँ", "बोतल साफ़"], "breastfeeding": ["स्तनपान", "निप्पल", "लैच"],
    "expressed-milk": ["निकाला हुआ दूध", "फ्रिज", "पंप"], "burping": ["डकार"], "gas-colic": ["गैस", "पेट दर्द", "रोना", "कोलिक"], "spit-up": ["दूध निकालना", "उल्टी"],
    "vomiting": ["उल्टी"], "diarrhoea": ["दस्त", "पतली पॉटी"], "constipation": ["कब्ज़", "कब्ज"], "poop-colour": ["पॉटी का रंग", "मल का रंग"], "fever": ["बुखार", "तापमान"],
    "breathing": ["साँस", "सांस"], "cold-cough": ["सर्दी", "खाँसी", "खांसी", "जुकाम", "नाक बंद"], "jaundice": ["पीलिया"], "sleep-amount": ["कितनी नींद", "कितना सोना"],
    "sleep-tips": ["नींद", "सुलाना", "सोता नहीं"], "safe-sleep": ["सुरक्षित नींद"], "sleep-regression": ["नींद बिगड़", "रात में जाग"], "tummy-time": ["पेट के बल"],
    "solids-start": ["ठोस खाना", "खाना शुरू"], "allergy": ["एलर्जी"], "choking": ["गला अटक", "दम घुट"], "water": ["पानी"], "cows-milk": ["गाय का दूध"], "honey": ["शहद"],
    "teething": ["दाँत", "दांत"], "brushing": ["ब्रश"], "diaper-rash": ["रैश", "चकत्ते"], "skin-rash": ["दाने", "त्वचा"], "cradle-cap": ["सिर पर पपड़ी"], "bath": ["नहलाना", "नहाना"],
    "nails": ["नाखून"], "growth": ["वज़न", "वजन", "लंबाई"], "growth-spurt": ["अचानक भूख"], "vaccines": ["टीका", "टीके"], "milestones": ["माइलस्टोन", "विकास"],
    "talking": ["बोलना", "शब्द"], "screen-time": ["स्क्रीन", "मोबाइल", "टीवी"], "potty-training": ["पॉटी ट्रेनिंग", "पॉटी सिखाना"], "tantrums": ["ज़िद", "गुस्सा"],
    "crying": ["रोना", "रो रहा", "रो रही"], "hiccups": ["हिचकी"], "car-travel": ["कार", "सफ़र", "यात्रा"], "parent-wellbeing": ["थकान", "उदास", "तनाव", "माँ की सेहत"] };
  E.forEach(e => { if (HI[e.id]) { e.keys.push(...HI[e.id]); e.w = [...(e.w || []), ...HI[e.id]]; } });   // a Hindi topic word is a strong signal
  const words = s => String(s || "").toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
  function score(entry, text, ageM) {
    let sc = 0;
    for (const k of entry.keys) {
      const hit = k.includes(" ") ? text.includes(k) : new RegExp(`(^| )${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
      if (hit) sc += (entry.w || []).includes(k) ? 3 : 1;
    }
    for (const k of entry.strong || []) if (text.includes(" " + k)) sc += 5;
    if (sc && entry.ages && ageM != null) sc += ageM >= entry.ages[0] && ageM < entry.ages[1] ? 1.5 : -1.5;
    return sc;
  }

  // Returns { entry, related: [entries], urgent: [messages], text } or null when nothing fits.
  function answer(question, ageMonths) {
    const text = " " + words(question) + " ";
    const urgentIds = [];
    for (const [id, re, hi] of RED_FLAGS) if (re.test(text) || hi.test(text)) urgentIds.push(id);
    // the age named in the question wins (it may be about another baby); otherwise the child's recorded age
    const age = statedAgeMonths(text) ?? ageMonths;
    if (/fever|bukhar|bukhaar|tapman|temperature|\b3[89](\.\d)?\b|10[0-4]|बुखार|बुख़ार|तापमान|ताप|बहुत\s*(गरम|गर्म)|(गरम|गर्म)\s*(लग|है)|bahut garam/.test(text) && age != null && age < 3) urgentIds.push("fever_under3");
    const urgent = urgentIds.map(id => URGENT[id]);
    const ranked = E.map(e => ({ e, s: score(e, text, ageMonths) })).filter(x => x.s >= 2).sort((a, b) => b.s - a.s);
    if (!ranked.length && !urgent.length) return null;
    return { entry: ranked[0]?.e || null, related: ranked.slice(1, 3).map(x => x.e), urgent, urgentIds };
  }

  // Which days a question asks about, for the numbers added from the logs ("how many feeds yesterday?").
  // daysSinceMonday: today's position in the week (Monday = 0). Returns day offsets from the start of
  // today: [from, to), so today = {from: 0, to: 1}, yesterday = {from: -1, to: 0}.
  function periodOf(question, daysSinceMonday = 0) {
    const t = " " + words(question).replace(/'s\b/g, "") + " ", has = re => re.test(t), dsm = daysSinceMonday;
    let m;
    if (has(/ (day before yesterday|parso|parson) /)) return { label: "the day before yesterday", from: -2, to: -1 };
    if (has(/ (yesterday|yday|kal|last night|kal raat) /)) return { label: "yesterday", from: -1, to: 0 };
    if ((m = t.match(/ (?:last|past|pichle|pichhle) (\d{1,2}) (?:days|din) /))) { const n = Math.max(1, Math.min(31, +m[1])); return { label: `in the last ${n} full days`, from: -n, to: 0 }; }
    if (has(/ (last|past|previous|pichle|pichhle) (week|hafte|hafta) /)) return { label: "last week", from: -dsm - 7, to: -dsm };
    if (has(/ (this|is) (week|hafte|hafta) /)) return { label: "this week so far", from: -dsm, to: 1 };
    return { label: "so far today", from: 0, to: 1 };
  }

  const api = { ENTRIES: E, URGENT, answer, periodOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.BCGuide = api;
})(typeof self !== "undefined" ? self : this);
