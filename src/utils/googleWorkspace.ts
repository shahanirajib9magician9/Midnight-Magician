export const SHAHANI_DRIVE_FOLDER_ID = '1XoDEXGYDyj1akwMF0lytFvUyvrpwwz8o';

export interface GoogleContactEntry {
  id: string;
  name: string;
  phone: string;
  email: string;
  photo: string;
}

/**
 * Uploads an image file to the user's Google Drive folder (falling back to Drive root if folder permission isn't writable),
 * sets anyone-with-link read permission, and returns the share URL.
 */
function resolveImageMimeType(file: File): string {
  if (file.type && file.type.startsWith('image/')) {
    return file.type;
  }
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  return 'image/jpeg';
}

export async function uploadImageToDriveFolder(
  file: File,
  accessToken: string,
  folderId: string = SHAHANI_DRIVE_FOLDER_ID
): Promise<{ fileId: string; shareUrl: string; directImageUrl: string }> {
  const mimeType = resolveImageMimeType(file);
  const uploadWithMetadata = async (metadata: Record<string, unknown>) => {
    const boundary = 'raj_drive_upload_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    const metaPart =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n`;
    const fileHeader =
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`;
    const endBoundary = `\r\n--${boundary}--`;

    const bodyBlob = new Blob([metaPart, fileHeader, file, endBoundary], {
      type: `multipart/related; boundary=${boundary}`,
    });

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink&supportsAllDrives=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: bodyBlob,
      }
    );
    return res;
  };

  let res = await uploadWithMetadata({
    name: file.name || `image_${Date.now()}.jpg`,
    mimeType,
    parents: [folderId],
  });

  // If the signed-in account doesn't have write permission on that folder, fall back to root Drive
  if (!res.ok && (res.status === 400 || res.status === 403 || res.status === 404)) {
    res = await uploadWithMetadata({
      name: file.name || `image_${Date.now()}.jpg`,
      mimeType,
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Drive upload failed (${res.status}): ${errText}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const uploaded = (await res.json()) as { id: string; webViewLink?: string };
  const fileId = uploaded.id;

  // Make uploaded file publicly viewable so anyone opening the app sees the photo
  try {
    const permRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions?supportsAllDrives=true`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
    if (!permRes.ok) {
      console.warn('Drive permission update returned', permRes.status);
    }
  } catch (permErr) {
    console.warn('Drive permission update skipped:', permErr);
  }

  return {
    fileId,
    shareUrl: `https://drive.google.com/file/d/${fileId}/view?usp=sharing`,
    directImageUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
  };
}

/**
 * Fetches Google Contacts with phone numbers using the People API.
 */
export async function fetchGoogleContacts(accessToken: string): Promise<GoogleContactEntry[]> {
  const res = await fetch(
    'https://people.googleapis.com/v1/people/me/connections?personFields=names,phoneNumbers,emailAddresses,photos&pageSize=300&sortOrder=FIRST_NAME_ASCENDING',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`People API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    connections?: Array<{
      resourceName?: string;
      names?: Array<{ displayName?: string }>;
      phoneNumbers?: Array<{ value?: string; canonicalForm?: string }>;
      emailAddresses?: Array<{ value?: string }>;
      photos?: Array<{ url?: string }>;
    }>;
  };

  const results: GoogleContactEntry[] = [];
  for (const person of data.connections || []) {
    const name = person.names?.[0]?.displayName?.trim() || '';
    const emails = person.emailAddresses?.[0]?.value?.trim() || '';
    const photo = person.photos?.[0]?.url?.trim() || '';
    const phones = person.phoneNumbers || [];

    if (phones.length === 0) continue;

    phones.forEach((ph, idx) => {
      const phone = (ph.canonicalForm || ph.value || '').trim();
      if (!phone) return;
      results.push({
        id: `${person.resourceName || name}_${idx}`,
        name: name || phone,
        phone,
        email: emails,
        photo,
      });
    });
  }

  return results;
}

/**
 * Parses a .vcf (vCard) file exported from a mobile phone into contact entries.
 */
export function parseVcfContacts(vcfText: string): GoogleContactEntry[] {
  const cards = vcfText.split(/BEGIN:VCARD/i).slice(1);
  const entries: GoogleContactEntry[] = [];

  cards.forEach((card, cardIdx) => {
    const fnMatch = card.match(/^FN[^:]*:(.+)$/im);
    const nMatch = card.match(/^N[^:]*:([^;\r\n]+)(?:;([^;\r\n]+))?/im);
    const name = (fnMatch?.[1] || [nMatch?.[2], nMatch?.[1]].filter(Boolean).join(' ') || '').trim();

    const emailMatch = card.match(/^EMAIL[^:]*:(.+)$/im);
    const email = (emailMatch?.[1] || '').trim();

    const telMatches = card.matchAll(/^TEL[^:]*:(.+)$/gim);
    let telIdx = 0;
    for (const m of telMatches) {
      const phone = (m[1] || '').trim();
      if (!phone) continue;
      entries.push({
        id: `vcf_${cardIdx}_${telIdx++}`,
        name: name || phone,
        phone,
        email,
        photo: '',
      });
    }
  });

  return entries;
}
