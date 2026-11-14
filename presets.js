// ===================== PRESETS (edit values here) =====================
// Field types:
//   pick      dropdown, found by its label   { type: "pick", label: "Stage", value: "Registered Not Paid" }
//   text      text input, found by its name  { type: "text", name: "Subject", value: "..." }
//   date      like text; value "TODAY" = today's date as dd/mm/yyyy
//   textarea  big text box, found by label   { type: "textarea", label: "Description", value: "..." }
// Dropdown values are matched ignoring case, spaces and dashes.
// Order matters: dependent dropdowns (e.g. Business Unit -> Opportunity Type) must come after their parent.
// "requires" = a selector that must exist on the page, so the right form is open.

// ---------- Opportunity ----------
const oppFields = ({ stage, businessUnit, type, amount, description }) => [
  { type: "date", name: "CloseDate", value: "TODAY" },
  { type: "pick", label: "Channel Source", value: "Phone" },
  { type: "pick", label: "Channel Source Sub Category", value: "Inbound" },
  { type: "pick", label: "Stage", value: stage },
  ...(businessUnit ? [{ type: "pick", label: "Business Unit", value: businessUnit }] : []),
  { type: "pick", label: "Opportunity Type", value: type },
  { type: "pick", label: "Customer Type", value: "B2C Customer" },
  { type: "pick", label: "Customer Country/Territory", value: "Kuwait" },
  { type: "text", name: "Opportunity_Amount_Original__c", value: amount },
  { type: "pick", label: "Opportunity Currency", value: "KWD - Kuwaiti Dinar" },
  ...(description
    ? [{ type: "textarea", label: "Opportunity Description/Comments", value: description }]
    : [])
];

// ---------- Lead ----------
// Last Name is required in Salesforce but is NOT filled here (type the customer's name yourself).
const leadFields = ({ learnerProfile, description }) => [
  { type: "pick", label: "Title", value: "Mr" },
  { type: "pick", label: "Lead Currency", value: "KWD - Kuwaiti Dinar" },
  { type: "pick", label: "Channel Source", value: "Phone" },
  { type: "pick", label: "Lead Status", value: "New" },
  { type: "pick", label: "Customer Country/Territory", value: "Kuwait" },
  { type: "pick", label: "Learner Profile", value: learnerProfile },
  { type: "pick", label: "Disability", value: "No data available" },
  { type: "textarea", label: "Lead Description/Comments", value: description }
];

// ---------- Description templates ----------
const DESC_AL = [
  "Adult Winter Course",
  "The CST called to inquire about the course levels, fees, duration, class schedule, and timetable for the upcoming courses.",
  "The CST was informed of the following:",
  "Each term is 30 hours over 5 weeks.",
  "Classes are held 3 times per week (Sunday, Monday, and Tuesday), 2 hours per class.",
  "Course fee: KD 245.",
  "Class timings depend on the level and branch and should be checked via SMS.",
  "Term 2: From 1st Nov 2026 To 1st Dec 2026",
  "Term 3: From 6th Dec 2026 To 12th Jan 2027",
  "Term 4: From 17th Jan 2027 To 16th Feb 2027"
].join("\n");

const DESC_YL = [
  "YL Winter Courses",
  "The CST called to inquire about the YL Winter Courses. The CST was provided with information regarding the available branches, course fees, and registration process.",
  "The CST was also informed that the student must complete the Placement Test (PT) first before proceeding with registration.",
  "Course Details:",
  "Course Duration: 4 months",
  "Each Session: 1 day, Friday or Saturday",
  "Session Duration: 3 hours with a 15-minute break",
  "Fee: KD 375",
  "Session Timings:",
  "9:30 AM–12:30 PM",
  "1:30 PM–4:30 PM",
  "- Term 1.1: Starting on 20 November 2026 and ending on 22/23 January 2027.",
  "- Term 1.2: Starting on 5/6 February 2027 and ending on 9 April 2027.",
  "- Term 2: From 1st   Nov 2026 to 1st Dec 2026",
  "The CST was advised accordingly."
].join("\n");

const DESC_IELTS = [
  "The customer contacted us to inquire about which type of IELTS test she should take.",
  "I informed her that the required IELTS test type depends on the requirements of the organization requesting the certificate, and I advised her to confirm the required test type with them before booking.",
  "I also informed her of the available IELTS test types and fees:",
  "• IELTS Standard: KWD 110",
  "• IELTS UKVI: KWD 110",
  "• IELTS Life Skills: KWD 64",
  "I advised the customer that IELTS bookings can only be made through the website, where she can choose the preferred test date, time, and venue, subject to availability.",
  "The customer was informed accordingly."
].join("\n");

const DESC_IELTS_PREP = [
  "The customer contacted us to inquire about the IELTS Intensive course.",
  "I informed the customer of the following course details:",
  "* Required Level: The candidate must complete a Placement Test (PT) and achieve Pre-Intermediate (A2) level.",
  "* Course Schedule : Starting from 27 September 2026, the course will run 4 days per week, Sunday to Wednesday, from 5:00 PM – 7:30 PM.",
  "* Session Duration: 2.5 hours.",
  "* Course Fee: 120 KWD.",
  "* Availability: Al-Mansouriya Branch (F2F) only.",
  "* Age: From 17 years old.",
  "* Skills Covered: Speaking, Reading, Writing, and Listening.",
  "",
  "IELTS Preparation – Winter (5-week extensive):",
  "* Required Level: Candidate must take a PT and be Pre-Intermediate (A2).",
  "* Attendance: 3 days a week, from Sunday to Tuesday.",
  "* Session Times: 5 PM – 7 PM or 7:30 PM – 9:30 PM (check SMS for accurate information).",
  "* Session Duration: 2 hours.",
  "* Course Price: KD 245.",
  "* Availability: Al-Mansouriya branch F2F only, and sometimes at Abu Fatira.",
  "* Age: Starting from 18 years old.",
  "* Note: Focuses on the 4 skills (Speaking, Reading, Writing, Listening).",
  "",
  "The customer was informed accordingly."
].join("\n");

// ---------- Groups shown in the popup ----------
const PRESET_GROUPS = [
  {
    group: "Opportunity",
    requires: 'input[name="CloseDate"]',
    presets: {
      "PL AD": oppFields({
        stage: "Registered Not Paid",
        type: "AL - General English",
        amount: "245"
      }),
      "PL YL": oppFields({
        stage: "Registered Not Paid",
        type: "YL - Other",
        amount: "375"
      }),
      "IELTS Info": oppFields({
        stage: "Initial Enquiry (Opportunity)",
        businessUnit: "E&E - Exams (IELTS)",
        type: "IELTS",
        amount: "110",
        description: DESC_IELTS
      })
    }
  },
  {
    group: "Lead",
    requires: 'input[name="lastName"]',
    presets: {
      "AD Lead": leadFields({ learnerProfile: "Adult Learner", description: DESC_AL }),
      "YL Lead": leadFields({ learnerProfile: "Young Learner", description: DESC_YL }),
      "IELTS Prep Lead": leadFields({ learnerProfile: "Adult Learner", description: DESC_IELTS_PREP })
    }
  }
];
