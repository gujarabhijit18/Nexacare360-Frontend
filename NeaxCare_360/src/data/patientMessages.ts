/** Chat copy for PatientAIAssistantPage lives in src/locales/patient-ai-assistant/ */

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  language?: string;
}

export const initialChatMessages: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'bot',
    text: 'Hello! I am NexaCare\'s AI Medical Concierge. I can help you analyze symptoms, map you to the best-suited clinical specialist, schedule appointments, and coordinate your SMS/WhatsApp reminder channels. How can I support your health journey today?',
    timestamp: 'Just now',
    language: 'English'
  }
];

export const chatSuggestedReplies = [
  'I have fever and body pain',
  'Who is your top cardiologist?',
  'How do I cancel my appointment?',
  'Simulate a WhatsApp reminder',
  'What are your opening hours?'
];

export const getBotResponse = (userInput: string): { reply: string; suggestions?: string[] } => {
  const query = userInput.toLowerCase().trim();

  if (query.includes('fever') || query.includes('cough') || query.includes('pain') || query.includes('symptom') || query.includes('sick')) {
    return {
      reply: 'I can see you might be dealing with some discomfort. Please use our **AI Symptom Checker** widget at the top of the portal. Just type your symptoms there, and our clinical engine will map you to the correct department (like General Medicine, Cardiology, or Orthopedics) and recommend the best doctor immediately.',
      suggestions: ['Check symptoms for chest pain', 'Check symptoms for seasonal flu', 'See all doctors']
    };
  }

  if (query.includes('doctor') || query.includes('specialist') || query.includes('cardiologist') || query.includes('neurologist') || query.includes('pediatrician')) {
    return {
      reply: 'NexaCare features highly-rated clinical specialists, including **Dr. Alexander Ross** (Cardiology), **Dr. Sarah Taylor** (General Medicine), **Dr. Lisa Park** (Neurology), and **Dr. Emily Chen** (Pediatrics). You can view their profiles and book directly under the "Search Doctors" section below.',
      suggestions: ['Book Dr. Alexander Ross', 'Book Dr. Sarah Taylor', 'See all doctors']
    };
  }

  if (query.includes('cancel') || query.includes('reschedule') || query.includes('change appointment')) {
    return {
      reply: 'You can easily manage your scheduled appointments under the **Your Appointment History** timeline below. Each upcoming appointment card features interactive "Reschedule" and "Cancel" buttons. The AI will immediately sync your adjustments and update your WhatsApp and SMS alerts.',
      suggestions: ['View appointment history', 'Book new appointment']
    };
  }

  if (query.includes('reminder') || query.includes('whatsapp') || query.includes('sms') || query.includes('voice') || query.includes('call')) {
    return {
      reply: 'NexaCare features three advanced reminder channels: **SMS Gateway**, **WhatsApp Interactive**, and **AI Outbound Voice Call**. When booking, you can choose your preferred channel. You can also test simulations for all three channels in the interactive widgets below!',
      suggestions: ['Simulate Voice Call', 'Check WhatsApp sandbox', 'Check SMS gateway']
    };
  }

  if (query.includes('hours') || query.includes('timing') || query.includes('open')) {
    return {
      reply: 'NexaCare Hospital is open 24/7 for Emergency and ICU support. Outpatient clinics operate Monday to Saturday from 08:00 AM to 08:00 PM. Our AI Patient Assistant is available 24/7 to manage your bookings.',
      suggestions: ['Book appointment', 'See available doctors']
    };
  }

  if (query.includes('hindi') || query.includes('namaste') || query.includes('doctor dikhana')) {
    return {
      reply: 'नमस्ते! मैं नेक्साकेयर एआई सहायक हूँ। क्या आप डॉक्टर अपॉइंटमेंट बुक करना चाहते हैं या लक्षणों की जांच करना चाहते हैं? मैं हिंदी में भी आपकी सहायता कर सकता हूँ।',
      suggestions: ['डॉक्टरों की सूची', 'अपॉइंटमेंट बुक करें']
    };
  }

  if (query.includes('spanish') || query.includes('hola')) {
    return {
      reply: '¡Hola! Soy tu asistente de NexaCare AI. ¿Te gustaría programar una cita o analizar tus síntomas? Estoy aquí para ayudarte en español.',
      suggestions: ['Ver médicos', 'Reservar cita']
    };
  }

  return {
    reply: 'I understand. I can assist you with booking smarter appointments, tracking clinical symptoms, rescheduling, or simulating SMS/WhatsApp/Voice Call automation. What would you like to do next?',
    suggestions: ['Symptom Checker', 'Browse Doctors', 'Simulate Outbound Call']
  };
};
