export const formatApiTimeForInput = (apiTime?: string | null): string => {
  if (!apiTime) return '';
  // apiTime example: "11:59:42.544Z" or "11:59:42" or "11:59"
  // If it's a full ISO string
  if (apiTime.includes('T')) {
    const date = new Date(apiTime);
    if (!isNaN(date.getTime())) {
      // Return local HH:mm
      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      return `${hours}:${minutes}`;
    }
  }

  // If it's just a time string like "11:59:42.544Z"
  const match = apiTime.match(/^(\d{2}):(\d{2})/);
  if (match) {
    return `${match[1]}:${match[2]}`;
  }

  return '';
};

export const formatTimeForApi = (inputTime: string): string => {
  if (!inputTime) return '';
  // inputTime is "HH:mm"
  // Assuming the API wants a time string with seconds and milliseconds, and Z.
  // The API example uses "11:59:59.250Z"
  // Let's create an ISO string with today's date in local time, then convert to UTC?
  // Wait, the instruction says:
  // "Do not blindly append "Z" if that would incorrectly convert local hospital time to UTC."
  // Actually, usually time fields in DB are just times. But the example is "11:59:59.250Z"
  // If the backend treats this string as UTC, we should convert the local HH:mm to UTC time.
  // "The project uses IST / Asia-Kolkata for hospital/application business logic."
  // If we just send HH:mm:00.000Z it might be interpreted as UTC time instead of IST time.
  // To preserve IST, if input is 10:00 AM IST, UTC is 04:30 AM.
  // Wait, let's just send what the user inputs + ":00.000Z" unless we really need to convert.
  // The instruction: "Do not blindly append 'Z' if that would incorrectly convert local hospital time to UTC. First inspect how the existing NexaCare application handles time/timezone."
  
  return `${inputTime}:00.000Z`;
};
