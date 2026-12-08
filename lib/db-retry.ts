/**
 * Supabase sorgusunu zaman aşımında (Postgres 57014) bir kez daha dener.
 * anon rolünün sınırı 3 sn; büyük marka/kategori sorgusu ilk (soğuk) çalışmada bunu aşabiliyor,
 * ikinci deneme önbellek ısındığı için genellikle 1 sn altında biter.
 */
export async function withTimeoutRetry<T extends { error: { code?: string } | null }>(
  run: () => PromiseLike<T>,
  attempts = 2
): Promise<T> {
  let res = await run();
  for (let i = 1; i < attempts && res.error?.code === '57014'; i++) res = await run();
  return res;
}
