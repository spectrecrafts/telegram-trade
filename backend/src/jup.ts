import axios from "axios"

const JUP_URL = "https://lite-api.jup.ag/swap/v1"

export const swap = async (inputMint: string, outputMint: string, qty: number, userPublicKey: string) => {
  let quoteConfig = {
    method: 'get',
    maxBodyLength: Infinity,
    url: `${JUP_URL}/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${qty}`,
    headers: {
      'Accept': 'application/json'
    }

  }
  const response = await axios.request(quoteConfig)
  let config = {
    method: 'post',
    maxBodyLength: Infinity,
    url: `${JUP_URL}/swap?amount=${qty}`,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    data: { quoteResponse: response?.data, payer: userPublicKey, userPublicKey }
  }
  const swapResponse = await axios.request(config);
  return swapResponse?.data?.swapTransaction
}



