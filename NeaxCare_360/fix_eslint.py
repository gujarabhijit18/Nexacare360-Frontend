import re

with open('src/pages/ProfilePage.tsx', 'r') as f:
    content = f.read()

# 1. Remove unused imports
content = re.sub(r"Briefcase, GraduationCap, BadgeCheck, CheckCircle2, Sparkles, FileText, BookOpen,", "", content)
content = re.sub(r"Clock, Camera,", "", content)

# 2. Remove unused state variables
content = re.sub(r"const \[qualification, setQualification\] = useState\(''\);\n", "", content)
content = re.sub(r"const \[licenseNumber, setLicenseNumber\] = useState\(''\);\n", "", content)
content = re.sub(r"const \[experience, setExperience\] = useState\(''\);\n", "", content)
content = re.sub(r"const \[specialization, setSpecialization\] = useState\(''\);\n", "", content)
content = re.sub(r"const \[certifications, setCertifications\] = useState\(''\);\n", "", content)
content = re.sub(r"const \[scheduleShift, setScheduleShift\] = useState\(''\);\n", "", content)

content = re.sub(r"const \[phoneError, setPhoneError\] = useState<string \| null>\(null\);\n", "", content)
content = re.sub(r"const \[avatarBlob, setAvatarBlob\] = useState<Blob \| null>\(null\);\n", "", content)
content = re.sub(r"const \[cropImageSrc, setCropImageSrc\] = useState<string \| null>\(null\);\n", "", content)
content = re.sub(r"const \[error, setError\] = useState<string \| null>\(null\);\n", "", content)

# Remove usage of removed state inside handleSave / fetchProfile
content = re.sub(r"          const resolvedQual = \(data as any\)\.qualification \|\| \(data as any\)\.degree;\n          if \(resolvedQual && resolvedQual !== 'string' && \(!isPharmacyRole \|\| !resolvedQual\.includes\('Pharm\.D'\)\)\) \{\n            setQualification\(resolvedQual\);\n          \}\n", "", content)
content = re.sub(r"          const resolvedLicense = \(data as any\)\.license_number \|\| \(data as any\)\.licenseNumber;\n          if \(resolvedLicense && resolvedLicense !== 'string' && \(!isPharmacyRole \|\| !resolvedLicense\.includes\('PH-8942-IN'\)\)\) \{\n            setLicenseNumber\(resolvedLicense\);\n          \}\n", "", content)
content = re.sub(r"          const resolvedExp = \(data as any\)\.experience \|\| \(data as any\)\.years_of_experience;\n          if \(resolvedExp && resolvedExp !== 'string' && \(!isPharmacyRole \|\| resolvedExp !== '8\+ Years Hospital Practice'\)\) \{\n            setExperience\(resolvedExp\);\n          \}\n", "", content)
content = re.sub(r"          const resolvedSpec = \(data as any\)\.specialization \|\| \(data as any\)\.specialty;\n          if \(resolvedSpec && resolvedSpec !== 'string' && \(!isPharmacyRole \|\| resolvedSpec !== 'Clinical Dispensation & Drug Therapy Management'\)\) \{\n            setSpecialization\(resolvedSpec\);\n          \}\n", "", content)
content = re.sub(r"          const resolvedCert = \(data as any\)\.certifications;\n          if \(resolvedCert && resolvedCert !== 'string' && \(!isPharmacyRole \|\| !resolvedCert\.includes\('Good Pharmacy Practice'\)\)\) \{\n            setCertifications\(resolvedCert\);\n          \}\n", "", content)
content = re.sub(r"          const resolvedShift = \(data as any\)\.scheduleShift \|\| \(data as any\)\.shift;\n          if \(resolvedShift && resolvedShift !== 'string' && \(!isPharmacyRole \|\| !resolvedShift\.includes\('Mon - Sat: 08:00 AM'\)\)\) \{\n            setScheduleShift\(resolvedShift\);\n          \}\n", "", content)

content = re.sub(r"      setPhoneError\('Please enter a 10-digit mobile number starting with 6-9'\);\n", "", content)
content = re.sub(r"      setPhoneError\(null\);\n", "", content)

# 3. Handle theme and fallback
content = re.sub(r"const { theme, currentUser, activeRole } = useApp\(\);", "const { currentUser, activeRole } = useApp();", content)
content = re.sub(r"  const fallback = getFallbackProfileDetails\(activeRole, currentUser\?\.specialty\);\n", "", content)

# 4. Remove setAvatarBlob
content = re.sub(r"    setAvatarBlob\(null\);\n", "", content)

# 5. Remove empty try catch
content = re.sub(r"          try \{\n          \} catch \{ \}\n", "", content)

with open('src/pages/ProfilePage.tsx', 'w') as f:
    f.write(content)

