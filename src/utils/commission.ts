// Split a booking's price between the company and the owner.
//   ৳3,500 at 10% → commission ৳350, owner ৳3,150
// Commission is rounded to whole taka, and the owner gets "the rest", so the two
// parts always add up to exactly the price (no taka lost to rounding).
export function splitPrice(totalPrice: number, commissionPercent: number) {
  const commissionAmount = Math.round((totalPrice * commissionPercent) / 100);
  return { commissionAmount, ownerEarning: totalPrice - commissionAmount };
}
