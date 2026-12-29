import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";

export const decodeBase64String = (string: string) => {
  if (string.length <= 2) {
    return null;
  }
  try {
    const decoded = atob(string.slice(1));
    const uint8Array = new Uint8Array(decoded.length);
    for (let i = 0; i < decoded.length; i += 1) {
      uint8Array[i] = decoded.charCodeAt(i);
    }
    return JSON.parse(strFromU8(unzlibSync(uint8Array)));
  } catch (error) {
    console.error("Failed to decode blueprint:", error);
    return null;
  }
};

export const encodeBase64String = (obj: unknown) => {
  try {
    const compressed = zlibSync(strToU8(JSON.stringify(obj)), { level: 9 });

    // Convert the compressed data to a string in chunks to avoid stack overflow
    const chunkSize = 8192;
    let result = "";
    for (let i = 0; i < compressed.length; i += chunkSize) {
      const chunk = compressed.slice(i, i + chunkSize);
      result += String.fromCharCode.apply(null, chunk as unknown as number[]);
    }

    return `0${btoa(result)}`;
  } catch (error) {
    console.error("Failed to encode blueprint:", error);
    return "";
  }
};
