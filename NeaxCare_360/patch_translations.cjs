const fs = require('fs');
const path = require('path');

const localesDir = '/home/abhi18/Desktop/NexacareGitHub/Nexacare360-Frontend/NeaxCare_360/src/locales/All Project';

const translations = {
  english: {
    srNo: "Sr. No.",
    patient: "Patient",
    appointment: "Appointment",
    suggestedBy: "Suggested By",
    diagnosis: "Diagnosis / Reason",
    ward: "Ward",
    los: "LOS",
    status: "Status",
    action: "Action"
  },
  hindi: {
    srNo: "क्र. सं.",
    patient: "मरीज़",
    appointment: "अपॉइंटमेंट",
    suggestedBy: "द्वारा सुझाव दिया गया",
    diagnosis: "निदान / कारण",
    ward: "वार्ड",
    los: "ठहरने की अवधि (LOS)",
    status: "स्थिति",
    action: "कार्रवाई"
  },
  marathi: {
    srNo: "क्र. सं.",
    patient: "रुग्ण",
    appointment: "अपॉइंटमेंट",
    suggestedBy: "यांनी सुचवले",
    diagnosis: "निदान / कारण",
    ward: "वॉर्ड",
    los: "राहण्याचा कालावधी (LOS)",
    status: "स्थिती",
    action: "कृती"
  }
};

for (const [lang, tableTrans] of Object.entries(translations)) {
  const filePath = path.join(localesDir, lang, 'translation.json');
  if (fs.existsSync(filePath)) {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    
    if (!data.bedAllocationPage.pending.table) {
      data.bedAllocationPage.pending.table = tableTrans;
    } else {
      data.bedAllocationPage.pending.table = {
        ...data.bedAllocationPage.pending.table,
        ...tableTrans
      };
    }
    
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
    console.log(`Updated ${lang} translations`);
  }
}
