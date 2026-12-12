import { config } from '../config';
import { getProductBySku } from './catalog';
import {
  getBotcakePageToken,
  sendBotcakeImageBySku,
  sendBotcakeText,
  sendBotcakeVideoBySku,
} from './botcake';
import { sendPancakeImageBySku, sendPancakeText } from './pancake';

export async function getActiveTransport(): Promise<'botcake' | 'pancake' | 'none'> {
  if (config.botcakePageToken || config.botcakePageTokensJson) return 'botcake';
  if (config.pancakeUserToken) return 'pancake';
  return 'none';
}

export async function sendTextMessage(pageId: string, psid: string, message: string) {
  const botcakeToken = await getBotcakePageToken(pageId);
  if (botcakeToken) {
    await sendBotcakeText(pageId, psid, message);
    return;
  }
  await sendPancakeText(pageId, psid, message);
}

export async function sendImageBySku(pageId: string, psid: string, sku: string) {
  const botcakeToken = await getBotcakePageToken(pageId);
  if (botcakeToken) {
    await sendBotcakeImageBySku(pageId, psid, sku);
    return;
  }
  await sendPancakeImageBySku(pageId, psid, sku);
}

export async function sendVideoBySku(pageId: string, psid: string, sku: string) {
  const botcakeToken = await getBotcakePageToken(pageId);
  if (botcakeToken) {
    await sendBotcakeVideoBySku(pageId, psid, sku);
    return;
  }
  const product = await getProductBySku(sku);
  if (product?.video_url) {
    await sendPancakeText(pageId, psid, product.video_url);
  }
}
