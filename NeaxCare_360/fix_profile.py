import re

with open('src/pages/ProfilePage.tsx', 'r') as f:
    content = f.read()

# 1. Remove getInitialVal and initialize state
content = re.sub(
    r"  const getInitialVal = \(key: string, defaultVal: string\) => \{.*?return defaultVal;\n  };\n",
    "",
    content,
    flags=re.DOTALL
)

content = re.sub(r"const \[displayName, setDisplayName\] = useState\(\(\) => getInitialVal\('displayName', currentUser\?\.name \|\| ''\)\);", "const [displayName, setDisplayName] = useState('');", content)
content = re.sub(r"const \[displayEmail, setDisplayEmail\] = useState\(\(\) => getInitialVal\('email', currentUser\?\.email \|\| ''\)\);", "const [displayEmail, setDisplayEmail] = useState('');", content)

content = re.sub(
    r"const \[phone, setPhone\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [phone, setPhone] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[address, setAddress\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [address, setAddress] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[bio, setBio\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [bio, setBio] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[qualification, setQualification\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [qualification, setQualification] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[licenseNumber, setLicenseNumber\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [licenseNumber, setLicenseNumber] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[experience, setExperience\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [experience, setExperience] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[specialization, setSpecialization\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [specialization, setSpecialization] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[certifications, setCertifications\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [certifications, setCertifications] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(
    r"const \[scheduleShift, setScheduleShift\] = useState\(\(\) => \{.*?return val;\n  \}\);",
    "const [scheduleShift, setScheduleShift] = useState('');",
    content,
    flags=re.DOTALL
)
content = re.sub(r"const \[gender, setGender\] = useState\(\(\) => getInitialVal\('gender', ''\)\);", "const [gender, setGender] = useState('');", content)
content = re.sub(r"const \[dateOfBirth, setDateOfBirth\] = useState\(\(\) => getInitialVal\('dateOfBirth', ''\)\);", "const [dateOfBirth, setDateOfBirth] = useState('');", content)
content = re.sub(r"const \[customAvatar, setCustomAvatar\] = useState\(\(\) => getInitialVal\('avatar', ''\)\);", "const [customAvatar, setCustomAvatar] = useState('');", content)


# 2. Fix fetchProfile overrides
fetch_profile_old = """          let localOverrides: any = null;
          try {
            const saved = localStorage.getItem(userKey);
            if (saved) localOverrides = JSON.parse(saved);
          } catch { }

          const resolvedName = localOverrides?.displayName || (data as any).full_name || (data as any).name || `${(data as any).first_name || ''} ${(data as any).last_name || ''}`.trim();
          if (resolvedName && resolvedName !== 'string') setDisplayName(resolvedName);
          const resolvedEmail = localOverrides?.email || data.email;
          if (resolvedEmail && resolvedEmail !== 'string') setDisplayEmail(resolvedEmail);
          const resolvedPhone = localOverrides?.phone || (data as any).phone || (data as any).phone_number;
          if (resolvedPhone && resolvedPhone !== 'string') setPhone(resolvedPhone);
          const resolvedGender = localOverrides?.gender || data.gender;
          if (resolvedGender && resolvedGender !== 'string') setGender(resolvedGender);
          const resolvedDob = localOverrides?.dateOfBirth || (data as any).date_of_birth || (data as any).dob;
          if (resolvedDob && resolvedDob !== 'string') setDateOfBirth(resolvedDob);
          const resolvedAddress = localOverrides?.address || (data as any).address;
          if (resolvedAddress && resolvedAddress !== 'string' && (!isPharmacyRole || resolvedAddress !== 'Ground Floor Pharmacy Dispensation Block, Counter A')) {
            setAddress(resolvedAddress);
          }
          const resolvedBio = localOverrides?.bio || (data as any).bio || (data as any).biography;
          if (resolvedBio && resolvedBio !== 'string' && !resolvedBio.includes('Chief Clinical Pharmacist with 8+ years') && !resolvedBio.includes('Licensed Pharmacist responsible')) {
            setBio(resolvedBio);
          }
          const resolvedQual = localOverrides?.qualification || (data as any).qualification || (data as any).degree;
          if (resolvedQual && resolvedQual !== 'string' && (!isPharmacyRole || !resolvedQual.includes('Pharm.D'))) {
            setQualification(resolvedQual);
          }
          const resolvedLicense = localOverrides?.licenseNumber || (data as any).license_number || (data as any).licenseNumber;
          if (resolvedLicense && resolvedLicense !== 'string' && (!isPharmacyRole || !resolvedLicense.includes('PH-8942-IN'))) {
            setLicenseNumber(resolvedLicense);
          }
          const resolvedExp = localOverrides?.experience || (data as any).experience || (data as any).years_of_experience;
          if (resolvedExp && resolvedExp !== 'string' && (!isPharmacyRole || resolvedExp !== '8+ Years Hospital Practice')) {
            setExperience(resolvedExp);
          }
          const resolvedSpec = localOverrides?.specialization || (data as any).specialization || (data as any).specialty;
          if (resolvedSpec && resolvedSpec !== 'string' && (!isPharmacyRole || resolvedSpec !== 'Clinical Dispensation & Drug Therapy Management')) {
            setSpecialization(resolvedSpec);
          }
          const resolvedCert = localOverrides?.certifications || (data as any).certifications;
          if (resolvedCert && resolvedCert !== 'string' && (!isPharmacyRole || !resolvedCert.includes('Good Pharmacy Practice'))) {
            setCertifications(resolvedCert);
          }
          const resolvedShift = localOverrides?.scheduleShift || (data as any).scheduleShift || (data as any).shift;
          if (resolvedShift && resolvedShift !== 'string' && (!isPharmacyRole || !resolvedShift.includes('Mon - Sat: 08:00 AM'))) {
            setScheduleShift(resolvedShift);
          }
          const resolvedImg = (data as any).profile_image || (data as any).profile_picture || (data as any).avatar;
          if (resolvedImg && resolvedImg !== 'string' && resolvedImg !== 'null' && !resolvedImg.includes('/media/null')) {
            try {
              const saved = localStorage.getItem(userKey);
              const parsed = saved ? JSON.parse(saved) : {};
              if (parsed?.avatar === 'removed') {
                setCustomAvatar('removed');
              } else if (parsed?.avatar) {
                setCustomAvatar(parsed.avatar);
              } else {
                setCustomAvatar(resolvedImg);
                parsed.avatar = resolvedImg;
                localStorage.setItem(userKey, JSON.stringify(parsed));
              }
            } catch (e) {
              console.warn('Failed to cache API avatar', e);
              setCustomAvatar(resolvedImg);
            }
            window.dispatchEvent(new Event('profile-updated'));
          } else {
            setCustomAvatar('removed');
            try {
              const saved = localStorage.getItem(userKey);
              const parsed = saved ? JSON.parse(saved) : {};
              parsed.avatar = 'removed';
              localStorage.setItem(userKey, JSON.stringify(parsed));
            } catch (e) {}
            window.dispatchEvent(new Event('profile-updated'));
          }"""

fetch_profile_new = """          const resolvedName = (data as any).full_name || (data as any).name || `${(data as any).first_name || ''} ${(data as any).last_name || ''}`.trim();
          if (resolvedName && resolvedName !== 'string') setDisplayName(resolvedName);
          const resolvedEmail = data.email;
          if (resolvedEmail && resolvedEmail !== 'string') setDisplayEmail(resolvedEmail);
          const resolvedPhone = (data as any).phone || (data as any).phone_number;
          if (resolvedPhone && resolvedPhone !== 'string') setPhone(resolvedPhone);
          const resolvedGender = data.gender;
          if (resolvedGender && resolvedGender !== 'string') setGender(resolvedGender);
          const resolvedDob = (data as any).date_of_birth || (data as any).dob;
          if (resolvedDob && resolvedDob !== 'string') setDateOfBirth(resolvedDob);
          const resolvedAddress = (data as any).address;
          if (resolvedAddress && resolvedAddress !== 'string' && (!isPharmacyRole || resolvedAddress !== 'Ground Floor Pharmacy Dispensation Block, Counter A')) {
            setAddress(resolvedAddress);
          }
          const resolvedBio = (data as any).bio || (data as any).biography;
          if (resolvedBio && resolvedBio !== 'string' && !resolvedBio.includes('Chief Clinical Pharmacist with 8+ years') && !resolvedBio.includes('Licensed Pharmacist responsible')) {
            setBio(resolvedBio);
          }
          const resolvedQual = (data as any).qualification || (data as any).degree;
          if (resolvedQual && resolvedQual !== 'string' && (!isPharmacyRole || !resolvedQual.includes('Pharm.D'))) {
            setQualification(resolvedQual);
          }
          const resolvedLicense = (data as any).license_number || (data as any).licenseNumber;
          if (resolvedLicense && resolvedLicense !== 'string' && (!isPharmacyRole || !resolvedLicense.includes('PH-8942-IN'))) {
            setLicenseNumber(resolvedLicense);
          }
          const resolvedExp = (data as any).experience || (data as any).years_of_experience;
          if (resolvedExp && resolvedExp !== 'string' && (!isPharmacyRole || resolvedExp !== '8+ Years Hospital Practice')) {
            setExperience(resolvedExp);
          }
          const resolvedSpec = (data as any).specialization || (data as any).specialty;
          if (resolvedSpec && resolvedSpec !== 'string' && (!isPharmacyRole || resolvedSpec !== 'Clinical Dispensation & Drug Therapy Management')) {
            setSpecialization(resolvedSpec);
          }
          const resolvedCert = (data as any).certifications;
          if (resolvedCert && resolvedCert !== 'string' && (!isPharmacyRole || !resolvedCert.includes('Good Pharmacy Practice'))) {
            setCertifications(resolvedCert);
          }
          const resolvedShift = (data as any).scheduleShift || (data as any).shift;
          if (resolvedShift && resolvedShift !== 'string' && (!isPharmacyRole || !resolvedShift.includes('Mon - Sat: 08:00 AM'))) {
            setScheduleShift(resolvedShift);
          }
          const resolvedImg = (data as any).profile_image || (data as any).profile_picture || (data as any).avatar;
          if (resolvedImg && resolvedImg !== 'string' && resolvedImg !== 'null' && !resolvedImg.includes('/media/null')) {
            setCustomAvatar(resolvedImg);
          } else {
            setCustomAvatar('removed');
          }
          window.dispatchEvent(new Event('profile-updated'));"""

content = content.replace(fetch_profile_old, fetch_profile_new)


# 3. handleSave localstorage remove
handle_save_old = """    // 1. Immediately update and persist to localStorage cache so personal details are NEVER lost
    const payload = {
      displayName: nextFullName,
      email: displayEmail,
      phone: nextPhone,
      address,
      bio,
      qualification,
      licenseNumber,
      experience,
      specialization,
      certifications,
      scheduleShift,
      gender: nextGender,
      dateOfBirth: nextDob,
      avatar: customAvatar || null
    };

    try {
      localStorage.setItem(userKey, JSON.stringify(payload));
    } catch (e) {
      console.warn('Failed to save profile overrides', e);
    }

    try {
      const rawSession = localStorage.getItem('nexacare_session');
      if (rawSession) {
        const sessionUser = JSON.parse(rawSession);
        if (sessionUser) {
          sessionUser.name = nextFullName;
          if (customAvatar && customAvatar !== 'removed') {
            sessionUser.avatar = customAvatar;
          }
          localStorage.setItem('nexacare_session', JSON.stringify(sessionUser));
        }
      }
    } catch (e) {
      console.warn('Failed to update session storage', e);
    }"""
content = content.replace(handle_save_old, "")


# 4. handlePhotoUpload remove
handle_upload_old = """      try {
        const saved = localStorage.getItem(userKey);
        const parsed = saved ? JSON.parse(saved) : {};
        parsed.avatar = base64String;
        localStorage.setItem(userKey, JSON.stringify(parsed));
      } catch (err) {
        console.warn('Failed to save avatar override locally', err);
      }"""
content = content.replace(handle_upload_old, "")

handle_remove_old = """    try {
      const saved = localStorage.getItem(userKey);
      const parsed = saved ? JSON.parse(saved) : {};
      parsed.avatar = 'removed';
      localStorage.setItem(userKey, JSON.stringify(parsed));
    } catch (err) {
      console.warn('Failed to remove avatar override', err);
    }"""
content = content.replace(handle_remove_old, "")


# 5. Fix payload construction (remove currentUser fallback)
payload_old = """      let profileImagePayload = '';
      if (customAvatar === 'removed') {
        profileImagePayload = '';
      } else if (customAvatar) {
        profileImagePayload = customAvatar;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      } else if (currentUser?.avatar) {
        profileImagePayload = currentUser.avatar;
      }"""
payload_new = """      let profileImagePayload = '';
      if (customAvatar === 'removed') {
        profileImagePayload = '';
      } else if (customAvatar) {
        profileImagePayload = customAvatar;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      }"""
content = content.replace(payload_old, payload_new)

payload_old2 = """      let profileImagePayload = '';
      if (nextImgRaw === 'removed') {
        profileImagePayload = '';
      } else if (nextImgRaw) {
        profileImagePayload = nextImgRaw;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      } else if (currentUser?.avatar) {
        profileImagePayload = currentUser.avatar;
      }"""
payload_new2 = """      let profileImagePayload = '';
      if (nextImgRaw === 'removed') {
        profileImagePayload = '';
      } else if (nextImgRaw) {
        profileImagePayload = nextImgRaw;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      }"""
content = content.replace(payload_old2, payload_new2)


# 6. Fix avatarSrc rendering (remove cleanUser)
avatar_old = """  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanProfile = profileData?.profile_image && profileData.profile_image !== 'string' && profileData.profile_image !== 'null' && !profileData.profile_image.includes('/media/null') ? profileData.profile_image : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';

  const rawAvatarSrc = cleanCustom === 'removed' ? '' : (cleanCustom || cleanProfile || cleanUser);"""

avatar_new = """  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanProfile = profileData?.profile_image && profileData.profile_image !== 'string' && profileData.profile_image !== 'null' && !profileData.profile_image.includes('/media/null') ? profileData.profile_image : '';

  const rawAvatarSrc = cleanCustom === 'removed' ? '' : (cleanCustom || cleanProfile);"""
content = content.replace(avatar_old, avatar_new)

with open('src/pages/ProfilePage.tsx', 'w') as f:
    f.write(content)

