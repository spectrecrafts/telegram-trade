import { Telegraf, Markup } from "telegraf";
import "dotenv/config"
import { PrismaClient } from "@prisma/client";
import { clusterApiUrl, Connection, Keypair, LAMPORTS_PER_SOL, Transaction, VersionedTransaction } from "@solana/web3.js";
import { Buffer } from "buffer"
import { getBalanceMessage } from "./solana.js";
import { swap } from "./jup.js";
const prisma = new PrismaClient();



const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN!);
const DEFAULT_KEYBOARD = Markup.inlineKeyboard([
  Markup.button.callback("Show public key", "public_key"),
  Markup.button.callback("Show private key ", "private_key"),
  Markup.button.callback("Buy", "buy")
])
const PENDING_USER_BUYS: Record<string, {
  isPending: boolean,
  mint?: string
}> = {}


bot.start(async (ctx) => {
  const existingUser = await prisma.users.findFirst({
    where: {
      tgUserId: ctx.chat.id.toString()
    }
  })
  if (existingUser) {
    const { empty, message } = await getBalanceMessage(existingUser?.publicKey);
    ctx.reply(`Welcome to my bot,
    ${empty ? "You do not have enough funds to trade on SOL" : message}`
      , {
        ...DEFAULT_KEYBOARD
      });

  } else {
    const keypair = Keypair.generate();
    await prisma.users.create({
      data: {
        tgUserId: ctx.chat.id.toString(),
        publicKey: keypair.publicKey.toBase58(),
        privateKey: Buffer.from(keypair.secretKey).toString('base64')
      }
    })

    ctx.reply(`your public key is ${keypair.publicKey.toBase58()}. You can now trade on solana. Add some SOL`, {
      ...DEFAULT_KEYBOARD
    })
  }

});


bot.action("public_key", async (ctx) => {
  const user = await prisma.users.findFirst({
    where: {
      tgUserId: ctx.chat?.id.toString()!
    }
  })
  const { empty, message } = await getBalanceMessage(user?.publicKey!)
  return ctx.reply(`your public key is ${user?.publicKey}. ${empty ? "You need to add SOL to trade" : message}`, {
    ...DEFAULT_KEYBOARD
  })
})


bot.action("private_key", async ctx => {
  const user = await prisma.users.findFirst({
    where: {
      tgUserId: ctx.chat?.id.toString()!
    }
  });
  ctx.reply(`Your private key is ${user?.privateKey}`)
})


bot.action('buy', async ctx => {
  PENDING_USER_BUYS[ctx.chat?.id!] = {
    isPending: true
  }
  ctx.reply('What token do you want to convert to')
})
bot.on('text', async (ctx) => {
  try {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const existingUser = await prisma.users.findFirst({
      where: {
        tgUserId: ctx.chat.id.toString()
      }
    })
    const userKeyPair = Keypair.fromSecretKey(new Uint8Array(Buffer.from(existingUser?.privateKey!, "base64")));
    const connection = new Connection(clusterApiUrl("mainnet-beta"), "confirmed")
    const message = ctx.message.text;

    if (PENDING_USER_BUYS[chatId]?.isPending && !PENDING_USER_BUYS[chatId]?.mint) {
      PENDING_USER_BUYS[chatId].mint = message;
      ctx.reply("What quantity do you want to buy")
    }

    else if (PENDING_USER_BUYS[chatId]?.isPending && PENDING_USER_BUYS[chatId]?.mint) {
      const swapTx = await swap("So11111111111111111111111111111111111111112", PENDING_USER_BUYS[chatId].mint, Number(message) * LAMPORTS_PER_SOL, existingUser?.publicKey!);
      const transaction = VersionedTransaction.deserialize((Buffer.from(swapTx, "base64")));
      transaction.sign([userKeyPair]);
      await connection.sendTransaction(transaction)
      delete PENDING_USER_BUYS[ctx.chat.id];
      ctx.reply("Swap successfull, Here is your transaction id", swapTx)
    }
  }
  catch (e: any) {
    console.error(e);
    ctx.reply("Error swaping assets")
  }
});

bot.launch();

