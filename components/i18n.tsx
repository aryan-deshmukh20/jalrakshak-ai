"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type Lang = "en" | "hi" | "mr";

const dict = {
  en: {
    overview: "Overview", monitoring: "Water Monitoring", zones: "Zone Management", map: "GIS Map",
    ai: "AI Water Intelligence", complaints: "Complaints", scheduling: "Supply Scheduling",
    weather: "Weather & Alerts", reports: "Reports", settings: "Settings", logout: "Log out",
    home: "Home", report: "Report Issue", myComplaints: "My Complaints", tasks: "My Tasks",
    schedule: "Water Supply Schedule", announcements: "Announcements", tips: "Water Conservation Tips",
    takePhoto: "TAKE PHOTO", gallery: "Choose from gallery", category: "Complaint category",
    description: "Description", location: "Location", attachGps: "Attach GPS location",
    zone: "Zone", submit: "Submit complaint", status: "Status", noSchedule: "No published schedule for your zone yet.",
    demo: "DEMO MODE – SIMULATED SENSOR DATA", acceptTask: "Accept Task", startWork: "Start Work",
    markResolved: "Mark Resolved", uploadPhoto: "Upload Resolution Photo", today: "Today",
    reportCta: "Report a water problem", trackCta: "Track complaints",
  },
  hi: {
    overview: "अवलोकन", monitoring: "जल निगरानी", zones: "ज़ोन प्रबंधन", map: "जीआईएस मानचित्र",
    ai: "एआई जल विश्लेषण", complaints: "शिकायतें", scheduling: "आपूर्ति समय-सारणी",
    weather: "मौसम व चेतावनी", reports: "रिपोर्ट", settings: "सेटिंग्स", logout: "लॉग आउट",
    home: "होम", report: "समस्या दर्ज करें", myComplaints: "मेरी शिकायतें", tasks: "मेरे कार्य",
    schedule: "जल आपूर्ति समय-सारणी", announcements: "घोषणाएँ", tips: "जल संरक्षण सुझाव",
    takePhoto: "फ़ोटो लें", gallery: "गैलरी से चुनें", category: "शिकायत श्रेणी",
    description: "विवरण", location: "स्थान", attachGps: "जीपीएस स्थान जोड़ें",
    zone: "ज़ोन", submit: "शिकायत भेजें", status: "स्थिति", noSchedule: "आपके ज़ोन की समय-सारणी अभी प्रकाशित नहीं हुई है।",
    demo: "डेमो मोड – सिम्युलेटेड सेंसर डेटा", acceptTask: "कार्य स्वीकारें", startWork: "काम शुरू करें",
    markResolved: "हल किया गया", uploadPhoto: "समाधान फ़ोटो अपलोड करें", today: "आज",
    reportCta: "पानी की समस्या दर्ज करें", trackCta: "शिकायत ट्रैक करें",
  },
  mr: {
    overview: "आढावा", monitoring: "पाणी निरीक्षण", zones: "झोन व्यवस्थापन", map: "जीआयएस नकाशा",
    ai: "एआय जल विश्लेषण", complaints: "तक्रारी", scheduling: "पुरवठा वेळापत्रक",
    weather: "हवामान व सूचना", reports: "अहवाल", settings: "सेटिंग्ज", logout: "लॉग आउट",
    home: "मुख्यपृष्ठ", report: "समस्या नोंदवा", myComplaints: "माझ्या तक्रारी", tasks: "माझी कामे",
    schedule: "पाणीपुरवठा वेळापत्रक", announcements: "घोषणा", tips: "पाणी बचत टिप्स",
    takePhoto: "फोटो काढा", gallery: "गॅलरीतून निवडा", category: "तक्रारीचा प्रकार",
    description: "वर्णन", location: "ठिकाण", attachGps: "जीपीएस स्थान जोडा",
    zone: "झोन", submit: "तक्रार पाठवा", status: "स्थिती", noSchedule: "तुमच्या झोनचे वेळापत्रक अद्याप प्रसिद्ध झालेले नाही.",
    demo: "डेमो मोड – सिम्युलेटेड सेन्सर डेटा", acceptTask: "काम स्वीकारा", startWork: "काम सुरू करा",
    markResolved: "निकाली काढले", uploadPhoto: "निराकरण फोटो अपलोड करा", today: "आज",
    reportCta: "पाण्याची समस्या नोंदवा", trackCta: "तक्रार ट्रॅक करा",
  },
} as const;

export type TKey = keyof (typeof dict)["en"];

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: TKey) => string }>({
  lang: "en",
  setLang: () => {},
  t: (k) => dict.en[k],
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    const saved = localStorage.getItem("jr-lang") as Lang | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted preference after hydration
    if (saved && saved in dict) setLangState(saved);
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("jr-lang", l);
    document.documentElement.lang = l;
  };
  return <Ctx.Provider value={{ lang, setLang, t: (k) => dict[lang][k] ?? dict.en[k] }}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useT();
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      className={`h-8 rounded-lg border bg-background px-2 text-xs ${className}`}
    >
      <option value="en">English</option>
      <option value="hi">हिन्दी</option>
      <option value="mr">मराठी</option>
    </select>
  );
}
