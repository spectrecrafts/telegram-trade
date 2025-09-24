import { clusterApiUrl, Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
export async function getBalanceMessage(publicKey: string) {
  const balance = await connection.getBalance(new PublicKey(publicKey));
  if (balance) {
    return {
      empty: false, message: `your balance is ${balance / LAMPORTS_PER_SOL}`
    };
  } else
    return {
      empty: true,
      message: ""
    }
}

