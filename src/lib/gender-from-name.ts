import "server-only";

// A patient's first name isn't a reliable gender signal on its own (unisex
// names, nicknames, typos), and this is a static dictionary lookup, not a
// real name-classification model — treat it strictly as a starting guess the
// doctor can always correct via the editable Gender cell, never as fact.
// Covers common Indian first names in romanized form plus the Devanagari
// (Hindi) and Gujarati spellings actually seen in this app's own bookings.
const FEMALE_NAMES = new Set(
  [
    "hetvi", "vishva", "meera", "mira", "dhara", "priti", "preeti", "payal", "tithi", "nidhi",
    "jiya", "vaishali", "tisha", "yana", "riya", "jarna", "sarvari", "sudha", "akanksha", "khyati",
    "hena", "heena", "nisha", "shreya", "anjali", "kavya", "kavita", "pooja", "puja", "neha",
    "priya", "divya", "sneha", "ritu", "rekha", "sunita", "sonal", "swati", "bhavna", "bhavika",
    "kajal", "komal", "manisha", "monika", "nikita", "pallavi", "radhika", "shweta", "shraddha",
    "shruti", "simran", "tanvi", "trisha", "urvashi", "vidya", "yamini", "aditi", "aarti", "arti",
    "deepika", "gauri", "isha", "juhi", "kiran", "lata", "madhuri", "mansi", "namrata", "nandini",
    "poonam", "rachna", "rashi", "reena", "rina", "sapna", "seema", "sharmila", "shilpa", "smita",
    "sonia", "vandana", "vani", "vrinda", "zara", "alia", "aaliya", "aliya",
    // Devanagari (Hindi) spellings for names above / seen in this app's data
    "मीरा", "हेना", "प्रीति", "नेहा", "प्रिया", "दिव्या", "स्नेहा", "पूजा",
    // Gujarati spellings seen in this app's data
    "ખ્યાતિ", "હેતવી", "વિશ્વા", "ધારા",
  ].map((n) => n.toLowerCase())
);

const MALE_NAMES = new Set(
  [
    "krishna", "ruchik", "raj", "rahul", "mehul", "મેહૂલ", "arjun", "rajeev", "rajiv", "karan", "vivaan",
    "vivan", "aarav", "aryan", "rohan", "rohit", "amit", "ankit", "vikas", "vikram", "vijay",
    "sanjay", "manoj", "suresh", "ramesh", "mahesh", "dinesh", "naresh", "yogesh", "kunal", "nikhil",
    "gaurav", "saurabh", "abhishek", "aditya", "akash", "ashish", "deepak", "gopal", "harsh", "jatin",
    "kartik", "kiran", "manish", "mohit", "nitin", "pankaj", "pranav", "prashant", "pratik", "rakesh",
    "ravi", "sachin", "sagar", "sanjeev", "shailesh", "shivam", "sunil", "tarun", "uday", "umesh",
    "varun", "vishal", "yash", "anil", "arun", "ashok", "bharat", "chetan", "darshan", "dhaval",
    "girish", "hardik", "hitesh", "jayesh", "jignesh", "kalpesh", "ketan", "mitesh", "nayan", "nilesh",
    "paresh", "parth", "piyush", "pratik", "rajesh", "rushabh", "sandeep", "sunny", "tejas", "vipul",
  ].map((n) => n.toLowerCase())
);

/**
 * Best-effort guess from a patient's first name only — returns null (leaves
 * Gender blank) rather than guessing when the name isn't recognized, since a
 * wrong auto-filled guess is worse than an honest blank the doctor can fill in.
 */
export function guessGenderFromName(fullName: string): "Male" | "Female" | null {
  const firstToken = fullName.trim().split(/\s+/)[0]?.toLowerCase();
  if (!firstToken) return null;
  if (FEMALE_NAMES.has(firstToken)) return "Female";
  if (MALE_NAMES.has(firstToken)) return "Male";
  return null;
}
