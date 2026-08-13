import "server-only";
import crypto from "crypto";
import fs from "fs";
import path from "path";

// Private half of the key pair registered with Meta via
// POST /{PHONE_NUMBER_ID}/whatsapp_business_encryption (see whatsapp-flow/keys/).
// *.pem is gitignored — never commit this file.
const PRIVATE_KEY_PATH = path.join(process.cwd(), "whatsapp-flow", "keys", "private_key.pem");

function getPrivateKey() {
  return fs.readFileSync(PRIVATE_KEY_PATH, "utf-8");
}

export type FlowEndpointRequest = {
  version: string;
  action: "INIT" | "data_exchange" | "BACK" | "ping";
  screen?: string;
  data?: Record<string, unknown>;
  flow_token?: string;
};

/**
 * Decrypts an incoming WhatsApp Flow Data Endpoint request. Meta encrypts a
 * random 128-bit AES key with our RSA public key (OAEP/SHA-256), then
 * encrypts the actual JSON payload with that AES key using AES-128-GCM.
 */
export function decryptFlowRequest(body: { encrypted_flow_data: string; encrypted_aes_key: string; initial_vector: string }) {
  const privateKey = getPrivateKey();

  const aesKey = crypto.privateDecrypt(
    { key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    Buffer.from(body.encrypted_aes_key, "base64")
  );

  const iv = Buffer.from(body.initial_vector, "base64");
  const flowDataBuffer = Buffer.from(body.encrypted_flow_data, "base64");
  const TAG_LENGTH = 16;
  const encryptedBody = flowDataBuffer.subarray(0, flowDataBuffer.length - TAG_LENGTH);
  const authTag = flowDataBuffer.subarray(flowDataBuffer.length - TAG_LENGTH);

  const decipher = crypto.createDecipheriv("aes-128-gcm", aesKey, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encryptedBody), decipher.final()]);

  return {
    request: JSON.parse(decrypted.toString("utf-8")) as FlowEndpointRequest,
    aesKey,
    iv,
  };
}

/**
 * Encrypts our JSON response the way Meta requires: same AES key as the
 * request, but with every byte of the IV flipped (XOR 0xFF) — Meta's stated
 * scheme for the reply direction, so the two directions never reuse the
 * exact same key+IV pair.
 */
export function encryptFlowResponse(responseObject: unknown, aesKey: Buffer, iv: Buffer): string {
  const flippedIv = Buffer.from(iv.map((b) => b ^ 0xff));
  const cipher = crypto.createCipheriv("aes-128-gcm", aesKey, flippedIv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(responseObject), "utf-8"), cipher.final(), cipher.getAuthTag()]);
  return encrypted.toString("base64");
}
