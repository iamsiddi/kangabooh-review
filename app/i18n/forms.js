/* Strings for the health record forms (vaccine, medicine course, illness, appointment, visit, medical summary).
 * English and Hindi. Standard: docs/kangaboo/localization-standard.md. All Hindi is new (30 Nov 2026), for the next review.
 * Frequencies (forms_freq_*) are display labels only: the saved value stays the English FREQS label in app.js. */
I18N.extend({ en: {
  forms_add: "Add", forms_name: "Name", forms_notes: "Notes", forms_comma: "comma-separated", forms_type: "Type", forms_phone: "Phone",
  // vaccines
  forms_vax_more: "Clinic, batch number, vaccination card photo", forms_clinic: "Clinic / hospital", forms_batch: "Batch number", forms_card_photo: "Photo of the vaccination card",
  forms_vax_edit: "Edit vaccines or due date", forms_vaccines: "Vaccines", forms_due_date: "Due date",
  forms_vax_record_title: "Record a vaccine given", forms_vax_plan_title: "Add a planned vaccine", forms_vax_record_sub: "From the vaccination card or the clinic's record.",
  forms_vax_plan_sub: "Name and date as written in your paediatrician's plan.", forms_vaccine: "Vaccine", forms_vaccine_ph: "as written on the card, e.g. Hexavalent 1",
  forms_from_doc: "from your paediatrician", forms_label: "Label", forms_label_ph: "e.g. 6 weeks, Travel", forms_vax_add_label: "Add vaccine",
  // medical summary
  forms_allergies_ph: "e.g. Cow's milk protein, Peanuts", forms_conditions_ph: "e.g. Reflux, Eczema", forms_birth_details: "Birth details",
  forms_weeks: "Weeks", forms_weight_kg: "Weight (kg)", forms_length_cm: "Length (cm)", forms_delivery: "Delivery",
  forms_delivery_normal: "Normal", forms_delivery_c: "C-section", forms_delivery_assisted: "Assisted",
  // medicine course
  forms_course_title: "Add medicine or vitamin", forms_course_name_ph: "e.g. Vitamin D3 drops", forms_dose: "Dose", forms_dose_hint: "as your doctor advised",
  forms_dose_ph: "As written on the prescription", forms_how_often: "How often", forms_first_dose: "First dose", forms_days: "For how many days", forms_days_hint: "leave empty if ongoing",
  forms_freq_24: "Once a day (OD)", forms_freq_12: "Twice a day (BD)", forms_freq_8: "3 times a day (TDS)", forms_freq_6: "4 times a day (QID)", forms_freq_0: "Only if needed (SOS)",
  // appointment
  forms_appt_book_title: "Book an appointment", forms_reason: "Reason", forms_reason_ph: "e.g. 10-week vaccines, check-up", forms_doctor: "Doctor", forms_place: "Place",
  forms_appt_notes: "Notes / questions to ask", forms_appt_done: "Done: add visit notes", forms_appt_cancel: "Cancel appointment",
  // illness
  forms_rx_banner: "🤖 Read automatically from the prescription. <b>Check every medicine and dose against the paper</b> before saving.",
  forms_rx_not_setup: "Automatic reading isn't set up yet, so please fill this in from the prescription.",
  forms_ill_edit: "Edit illness", forms_ill_review: "Review prescription", forms_ill_unwell_q: "Was the baby unwell?", forms_ill_yes: "Yes, unwell", forms_ill_no: "No, routine check",
  forms_issue: "Issue", forms_issue_ph: "e.g. Cold and cough, Fever", forms_started: "Started", forms_symptoms: "Symptoms", forms_symptoms_ph: "e.g. runny nose, 38.5°C",
  forms_diagnosis: "Diagnosis", forms_meds_prescribed: "Medicines prescribed", forms_add_med: "Add medicine",
  forms_ill_schedule: "Add medicines to Tasks", forms_ill_schedule_help: "Creates a dose schedule (Given / Skip) for medicines with a fixed frequency, ending after the number of days.",
  forms_mark_recovered: "Mark recovered today", forms_illness: "Illness", forms_hard_to_read: "Hard to read: please check",
  forms_med_name_ph: "Medicine name and strength", forms_med_dose_ph: "Dose, as prescribed", forms_med_days_ph: "Days", forms_med_how_often: "How often?", forms_med_notes_ph: "Instructions, e.g. after food",
  // visits
  forms_visit_add: "Add a past doctor visit", forms_doctor_clinic: "Doctor / clinic", forms_doctor_name_ph: "Doctor's name", forms_visit_date: "Visit date",
  forms_visit_notes_ph: "Advice, diagnosis, follow-up…", forms_rx: "Prescription", forms_rx_hint: "optional · PDF or photo", forms_rx_read: "Read the prescription",
  forms_rx_read_help: "Fill in the illness and medicines from it, for you to check", forms_visit_save: "Save visit", forms_visit_edit_label: "Edit visit",
  forms_visit_edit: "Edit doctor visit", forms_visit_delete_label: "Delete visit",
  // NEW (1 Dec 2026, Medicine Safety Integrity phase 2 / audit v4 MED + NIGHT-UI): first draft
  forms_days_hint_edit: "counted from the first day; leave empty if ongoing",
  forms_days_from: "Counted from {date}",
}, hi: {
  forms_add: "जोड़ें", forms_name: "नाम", forms_notes: "नोट", forms_comma: "कॉमा लगाकर अलग करें", forms_type: "किस तरह की", forms_phone: "फ़ोन",
  forms_vax_more: "क्लिनिक, बैच नंबर, टीकाकरण कार्ड की फ़ोटो", forms_clinic: "क्लिनिक / अस्पताल", forms_batch: "बैच नंबर", forms_card_photo: "टीकाकरण कार्ड की फ़ोटो",
  forms_vax_edit: "टीके या तय तारीख़ बदलें", forms_vaccines: "टीके", forms_due_date: "तय तारीख़",
  forms_vax_record_title: "लग चुके टीके की एंट्री", forms_vax_plan_title: "तय टीका जोड़ें", forms_vax_record_sub: "टीकाकरण कार्ड या क्लिनिक के रिकॉर्ड से।",
  forms_vax_plan_sub: "नाम और तारीख़ वैसे ही, जैसे डॉक्टर के प्लान में लिखे हैं।", forms_vaccine: "टीका", forms_vaccine_ph: "जैसा कार्ड पर लिखा है, जैसे Hexavalent 1",
  forms_from_doc: "डॉक्टर से", forms_label: "लेबल", forms_label_ph: "जैसे 6 हफ़्ते, यात्रा", forms_vax_add_label: "टीका जोड़ें",
  forms_allergies_ph: "जैसे गाय के दूध का प्रोटीन, मूँगफली", forms_conditions_ph: "जैसे रिफ़्लक्स, एक्ज़िमा", forms_birth_details: "जन्म की जानकारी",
  forms_weeks: "हफ़्ते", forms_weight_kg: "वज़न (kg)", forms_length_cm: "लंबाई (cm)", forms_delivery: "डिलीवरी",
  forms_delivery_normal: "नॉर्मल", forms_delivery_c: "सी-सेक्शन", forms_delivery_assisted: "असिस्टेड",
  forms_course_title: "दवा या विटामिन जोड़ें", forms_course_name_ph: "जैसे विटामिन D3 की बूँदें", forms_dose: "खुराक", forms_dose_hint: "जैसा डॉक्टर ने बताया",
  forms_dose_ph: "जैसा पर्ची पर लिखा है", forms_how_often: "कितनी बार", forms_first_dose: "पहली खुराक", forms_days: "कितने दिन", forms_days_hint: "जारी रहे तो ख़ाली छोड़ें",
  forms_freq_24: "दिन में एक बार (OD)", forms_freq_12: "दिन में दो बार (BD)", forms_freq_8: "दिन में 3 बार (TDS)", forms_freq_6: "दिन में 4 बार (QID)", forms_freq_0: "सिर्फ़ ज़रूरत पर (SOS)",
  forms_appt_book_title: "अपॉइंटमेंट बुक करें", forms_reason: "किस लिए", forms_reason_ph: "जैसे 10 हफ़्ते के टीके, जाँच", forms_doctor: "डॉक्टर", forms_place: "जगह",
  forms_appt_notes: "नोट / पूछने वाले सवाल", forms_appt_done: "हो गई: विज़िट के नोट जोड़ें", forms_appt_cancel: "अपॉइंटमेंट रद्द करें",
  forms_rx_banner: "🤖 पर्ची से अपने-आप पढ़ा गया। सेव करने से पहले <b>हर दवा और खुराक को काग़ज़ से मिलाएँ</b>।",
  forms_rx_not_setup: "अपने-आप पढ़ना अभी सेट नहीं है, इसलिए पर्ची देखकर ख़ुद भरें।",
  forms_ill_edit: "बीमारी बदलें", forms_ill_review: "पर्ची जाँचें", forms_ill_unwell_q: "क्या बच्चा बीमार था?", forms_ill_yes: "हाँ, बीमार", forms_ill_no: "नहीं, रूटीन जाँच",
  forms_issue: "परेशानी", forms_issue_ph: "जैसे सर्दी-खाँसी, बुखार", forms_started: "शुरू हुई", forms_symptoms: "लक्षण", forms_symptoms_ph: "जैसे नाक बहना, 38.5°C",
  forms_diagnosis: "डॉक्टर ने क्या बताया", forms_meds_prescribed: "लिखी गई दवाएँ", forms_add_med: "दवा जोड़ें",
  forms_ill_schedule: "दवाएँ 'Tasks' में जोड़ें", forms_ill_schedule_help: "तय समय वाली दवाओं का खुराक-शेड्यूल (दी / छोड़ी) बनाता है, जो बताए गए दिनों के बाद ख़त्म हो जाता है।",
  forms_mark_recovered: "आज ठीक हुए — रिकॉर्ड करें", forms_illness: "बीमारी", forms_hard_to_read: "पढ़ने में मुश्किल: कृपया जाँचें",
  forms_med_name_ph: "दवा का नाम और ताक़त", forms_med_dose_ph: "खुराक, जैसा लिखा है", forms_med_days_ph: "दिन", forms_med_how_often: "कितनी बार?", forms_med_notes_ph: "निर्देश, जैसे खाने के बाद",
  forms_visit_add: "पिछली डॉक्टर विज़िट जोड़ें", forms_doctor_clinic: "डॉक्टर / क्लिनिक", forms_doctor_name_ph: "डॉक्टर का नाम", forms_visit_date: "विज़िट की तारीख़",
  forms_visit_notes_ph: "सलाह, क्या बताया, अगली बार कब…", forms_rx: "पर्ची", forms_rx_hint: "ज़रूरी नहीं · PDF या फ़ोटो", forms_rx_read: "पर्ची पढ़वाएँ",
  forms_rx_read_help: "उससे बीमारी और दवाएँ भर दी जाएँगी, आपके जाँचने के लिए", forms_visit_save: "विज़िट सेव करें", forms_visit_edit_label: "विज़िट बदलें",
  forms_visit_edit: "डॉक्टर विज़िट बदलें", forms_visit_delete_label: "विज़िट मिटाएँ",
  // NEW (1 Dec 2026, Medicine Safety Integrity phase 2 / audit v4 MED + NIGHT-UI): first draft, Hindi for the native review round
  forms_days_hint_edit: "पहले दिन से गिनें; जारी हो तो खाली छोड़ें",
  forms_days_from: "{date} से गिना गया",
} });
