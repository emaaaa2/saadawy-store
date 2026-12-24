<template>
  <div class="px-6 py-phi-3 max-w-2xl mx-auto">
    <h1 class="text-phi-h2 font-bold text-ink mb-phi-3">{{ $t('checkout.title') }}</h1>

    <div v-if="cart.items.length === 0" class="text-center py-phi-4">
      <Icon name="mdi:cart-off" class="text-5xl text-ink/20 mb-4" />
      <p class="text-ink font-semibold mb-1">{{ $t('checkout.empty') }}</p>
      <NuxtLink to="/" class="text-gold hover:underline text-sm"
        >{{ $t('checkout.continueShopping') }}</NuxtLink
      >
    </div>

    <form v-else @submit.prevent="handleSubmit" class="space-y-phi-2">
      <div v-if="user" class="flex items-center gap-2 text-sm text-ink/80 bg-sage/10 rounded-xl px-4 py-3">
        <Icon name="mdi:check-circle-outline" class="text-lg text-sage shrink-0" />
        <span>{{ $t('checkout.signedInAs', { email: user.email }) }}</span>
      </div>
      <div v-else class="flex flex-wrap items-center justify-between gap-3 text-sm bg-page border border-ink/10 rounded-xl px-4 py-3">
        <span class="text-ink/80">{{ $t('checkout.guestHint') }}</span>
        <NuxtLink
          to="/login?next=/checkout"
          class="flex items-center gap-2 font-semibold text-ink bg-surface border border-ink/20 rounded-full px-4 py-1.5 hover:border-gold transition shrink-0"
        >
          <GoogleIcon />
          {{ $t('checkout.signIn') }}
        </NuxtLink>
      </div>

      <div class="bg-page border border-ink/10 rounded-2xl p-5">
        <h3 class="font-semibold text-ink mb-3">{{ $t('checkout.summary') }}</h3>
        <div
          v-for="item in cart.items"
          :key="cartLineKey(item)"
          class="flex justify-between gap-3 text-sm py-2 border-b border-ink/10 last:border-0"
        >
          <span class="text-ink/80"
            ><bdi>{{ cartItemName(item) }}</bdi> × {{ item.quantity }}</span
          >
          <span class="font-medium text-ink shrink-0"
            >{{ price((item.sale_price ?? item.price) * item.quantity) }}</span
          >
        </div>
        <div class="flex items-center gap-2 pt-3 border-t border-ink/10">
          <input
            v-model="couponCode"
            type="text"
            dir="ltr"
            :placeholder="$t('checkout.couponPlaceholder')"
            :disabled="!!appliedCoupon"
            class="flex-1 min-w-0 border border-ink/20 rounded-lg px-3 py-2 outline-none focus:border-gold text-sm uppercase rtl:text-right disabled:bg-ink/5 disabled:text-ink/50"
          />
          <button
            v-if="!appliedCoupon"
            type="button"
            :disabled="isApplyingCoupon || !couponCode.trim()"
            class="text-sm font-semibold text-ink px-4 py-2 rounded-lg border border-ink/20 hover:bg-ink/5 transition disabled:opacity-50 shrink-0"
            @click="handleApplyCoupon"
          >
            {{ isApplyingCoupon ? "..." : $t('checkout.apply') }}
          </button>
          <button
            v-else
            type="button"
            class="text-sm font-semibold text-red-500 px-4 py-2 rounded-lg border border-red-200 dark:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-500/15 transition shrink-0"
            @click="removeCoupon"
          >
            {{ $t('checkout.remove') }}
          </button>
        </div>
        <p v-if="couponError" class="text-xs text-red-500 mt-1">{{ couponError }}</p>
        <p v-if="appliedCoupon" class="text-xs text-sage mt-1">
          {{ $t('checkout.couponApplied', { code: appliedCoupon.code, amount: price(appliedCoupon.discount) }) }}
        </p>

        <!-- A purchase voucher from the shop (SV-XXXX-XXXX): works together with a coupon. -->
        <div class="flex items-center gap-2 pt-3">
          <input
            id="checkout-voucher"
            v-model="voucherCode"
            type="text"
            dir="ltr"
            :placeholder="$t('checkout.voucher.placeholder')"
            :aria-label="$t('checkout.voucher.placeholder')"
            :disabled="!!appliedVoucher"
            class="flex-1 min-w-0 border border-ink/20 rounded-lg px-3 py-2 outline-none focus:border-gold text-sm uppercase placeholder:normal-case rtl:text-right disabled:bg-ink/5 disabled:text-ink/50"
            @keydown.enter.prevent="handleApplyVoucher"
          />
          <button
            v-if="!appliedVoucher"
            type="button"
            :disabled="isApplyingVoucher || !voucherCode.trim()"
            class="text-sm font-semibold text-ink px-4 py-2 rounded-lg border border-ink/20 hover:bg-ink/5 transition disabled:opacity-50 shrink-0"
            @click="handleApplyVoucher"
          >
            {{ isApplyingVoucher ? "..." : $t('checkout.apply') }}
          </button>
          <button
            v-else
            type="button"
            class="text-sm font-semibold text-red-500 px-4 py-2 rounded-lg border border-red-200 dark:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-500/15 transition shrink-0"
            @click="removeVoucher"
          >
            {{ $t('checkout.remove') }}
          </button>
        </div>
        <p v-if="voucherError" class="text-xs text-red-500 mt-1">{{ voucherError }}</p>
        <p v-if="appliedVoucher" class="text-xs text-sage mt-1">
          {{ $t('checkout.voucher.applied', { amount: price(appliedVoucher.amount) }) }}
        </p>
        <!-- Only once the delivery fee is known: before that the leftover would look bigger than it is. -->
        <p v-if="voucherLeftover > 0 && form.governorate" class="flex gap-1 text-xs text-ink mt-1" role="status">
          <Icon name="mdi:alert-circle-outline" class="text-sm text-gold shrink-0 mt-px" />
          {{ $t('checkout.voucher.leftover', { amount: price(voucherLeftover) }) }}
        </p>

        <div v-if="appliedCoupon" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.discount') }}</span>
          <span>- {{ price(appliedCoupon.discount) }}</span>
        </div>
        <div v-if="form.governorate" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.shipping') }}</span>
          <span>{{ shippingFee === 0 ? $t('checkout.free') : price(shippingFee) }}</span>
        </div>
        <p v-else class="text-xs text-taupe pt-3">{{ $t('checkout.pickGovernorateForShipping') }}</p>
        <div v-if="voucherAmount" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.voucher.paid') }}</span>
          <span>- {{ price(voucherAmount) }}</span>
        </div>
        <div class="flex justify-between pt-3 font-bold text-ink">
          <span>{{ $t('checkout.total') }}</span>
          <span>{{ price(finalTotal) }}</span>
        </div>
      </div>

      <div class="space-y-4">
        <div>
          <label for="checkout-name" class="block text-sm font-medium text-ink mb-1"
            >{{ $t('checkout.fullName') }}</label
          >
          <input
            id="checkout-name"
            v-model="form.customerName"
            type="text"
            dir="auto"
            required
            autocomplete="name"
            class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold"
          />
        </div>
        <div>
          <label for="checkout-phone" class="block text-sm font-medium text-ink mb-1"
            >{{ $t('checkout.phone') }}</label
          >
          <input
            id="checkout-phone"
            v-model="form.phone"
            type="tel"
            dir="ltr"
            required
            autocomplete="tel"
            :aria-invalid="Boolean(phoneError)"
            aria-describedby="checkout-phone-error"
            class="w-full border rounded-lg px-4 py-2.5 outline-none focus:border-gold rtl:text-right"
            :class="phoneError ? 'border-red-500' : 'border-ink/20'"
            @input="phoneError = ''"
          />
          <p v-if="phoneError" id="checkout-phone-error" class="text-sm text-red-500 mt-1">{{ phoneError }}</p>
        </div>
        <div>
          <label for="checkout-governorate" class="block text-sm font-medium text-ink mb-1"
            >{{ $t('checkout.governorate') }}</label
          >
          <select
            id="checkout-governorate"
            v-model="form.governorate"
            required
            class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface"
          >
            <option value="" disabled>{{ $t('checkout.pickGovernorate') }}</option>
            <option v-for="g in governorates" :key="g.value" :value="g.value">{{ governorateName(g) }}</option>
          </select>
        </div>
        <div>
          <label for="checkout-area" class="block text-sm font-medium text-ink mb-1"
            >{{ $t('checkout.area') }}</label
          >
          <AreaPicker
            id="checkout-area"
            v-model="form.area"
            :governorate="form.governorate"
            :invalid="addressError.field === 'area'"
            describedby="checkout-area-error"
            @update:model-value="clearAddressError('area')"
          />
          <p v-if="addressError.field === 'area'" id="checkout-area-error" class="text-sm text-red-500 mt-1">{{ addressError.message }}</p>
        </div>
        <div>
          <label for="checkout-address" class="block text-sm font-medium text-ink mb-1"
            >{{ $t('checkout.street') }}</label
          >
          <input
            id="checkout-address"
            v-model="form.address"
            type="text"
            required
            dir="auto"
            :maxlength="ADDRESS_LIMITS.street"
            autocomplete="address-line1"
            :placeholder="$t('checkout.streetPlaceholder')"
            :aria-invalid="addressError.field === 'address'"
            aria-describedby="checkout-address-error"
            class="w-full border rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe"
            :class="addressError.field === 'address' ? 'border-red-500' : 'border-ink/20'"
            @input="clearAddressError('address')"
          />
          <p v-if="addressError.field === 'address'" id="checkout-address-error" class="text-sm text-red-500 mt-1">{{ addressError.message }}</p>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div v-for="part in buildingParts" :key="part.key">
            <label :for="`checkout-${part.key}`" class="block text-sm font-medium text-ink mb-1">
              {{ $t(`checkout.${part.key}`) }}
              <span v-if="!part.required" class="font-normal text-taupe text-xs">{{ $t('checkout.optional') }}</span>
            </label>
            <input
              :id="`checkout-${part.key}`"
              v-model="form[part.key]"
              type="text"
              dir="auto"
              :required="part.required"
              :maxlength="ADDRESS_LIMITS[part.key]"
              :placeholder="$t(`checkout.${part.key}Placeholder`)"
              :aria-invalid="addressError.field === part.key"
              :aria-describedby="part.required ? `checkout-${part.key}-error` : undefined"
              class="w-full border rounded-lg px-3 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe"
              :class="addressError.field === part.key ? 'border-red-500' : 'border-ink/20'"
              @input="clearAddressError(part.key)"
            />
          </div>
          <p v-if="addressError.field === 'building'" id="checkout-building-error" class="col-span-3 -mt-2 text-sm text-red-500">{{ addressError.message }}</p>
        </div>
      </div>

      <!-- Notes on the order: mostly the colour or scent the customer wants, for products that don't
           have their colours on the website yet. Shown to the shop in the order email and dashboard. -->
      <div>
        <label for="checkout-notes" class="block text-sm font-medium text-ink mb-1">
          {{ $t('checkout.notes.label') }} <span class="text-taupe font-normal">{{ $t('checkout.notes.optional') }}</span>
        </label>
        <textarea
          id="checkout-notes"
          v-model="form.notes"
          dir="auto"
          rows="3"
          maxlength="500"
          :placeholder="$t('checkout.notes.placeholder')"
          class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface text-ink"
        ></textarea>
        <p class="flex items-center gap-1 text-xs text-taupe mt-1">
          <Icon name="mdi:palette-outline" class="text-sm text-gold shrink-0" />
          {{ $t('checkout.notes.hint') }}
        </p>
      </div>

      <div>
        <span class="block text-sm font-medium text-ink mb-2"
          >{{ $t('checkout.paymentMethod') }}</span
        >
        <div class="space-y-2">
          <label
            v-for="method in paymentMethods"
            :key="method.value"
            class="flex items-center gap-3 border border-ink/20 rounded-lg p-3 cursor-pointer has-[:checked]:border-gold has-[:checked]:bg-gold/5"
          >
            <input
              v-model="form.paymentMethod"
              type="radio"
              :value="method.value"
              required
            />
            <Icon :name="method.icon" class="text-lg text-ink" />
            <span class="text-sm text-ink">{{ $t(`checkout.payment.${method.value}`) }}</span>
          </label>
        </div>
        <!-- Card: paid at the branch only, so an online order can't be placed with it. -->
        <div
          v-if="form.paymentMethod === 'card'"
          class="mt-3 rounded-2xl border-2 border-gold/60 bg-gold/10 p-4"
          role="alert"
        >
          <h3 class="flex items-center gap-2 font-bold text-ink mb-1">
            <Icon name="mdi:storefront-outline" class="text-2xl text-gold shrink-0" />
            {{ $t('checkout.cardBranch.title') }}
          </h3>
          <p class="text-sm text-ink">{{ $t('checkout.cardBranch.text') }}</p>
          <p v-if="branchAddress" class="text-xs text-taupe mt-2" dir="auto">{{ branchAddress }}</p>
          <a
            v-if="storeSettings.mapUrl"
            :href="storeSettings.mapUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-2 inline-flex items-center gap-1 text-xs text-taupe underline hover:text-ink"
          >
            <Icon name="mdi:map-marker-outline" class="text-sm" />
            {{ $t('checkout.cardBranch.map') }}
          </a>
        </div>
        <!-- Mobile wallet / InstaPay: where to send the money, and the screenshot (optional here,
             it can also be sent from the success page or on WhatsApp). -->
        <div
          v-if="form.paymentMethod === 'bank_transfer' && finalTotal > 0"
          class="mt-3 rounded-2xl border-2 border-gold/60 bg-gold/10 p-4"
        >
          <h3 class="flex items-center gap-2 font-bold text-ink mb-2">
            <Icon name="mdi:cellphone-arrow-down" class="text-2xl text-gold shrink-0" />
            {{ $t('checkout.success.transferStepsTitle') }}
          </h3>
          <template v-if="transferAccounts.length">
            <p class="text-sm text-ink mb-3">
              <i18n-t keypath="checkout.proof.total" tag="span" scope="global">
                <template #amount><strong class="whitespace-nowrap">{{ price(finalTotal) }}</strong></template>
              </i18n-t>
            </p>
            <PaymentProofFields
              id="checkout-proof"
              v-model:channel="proofChannel"
              v-model:file="proofFile"
              v-model:sender="proofSender"
              v-model:amount="proofAmount"
              :accounts="transferAccounts"
              :expected-amount="finalTotal"
              optional
            />
            <p class="text-xs text-taupe mt-2">{{ $t('checkout.proof.later') }}</p>
          </template>
          <p v-else class="flex gap-2 text-xs leading-relaxed text-ink">
            <Icon name="mdi:whatsapp" class="text-base text-[#25D366] shrink-0 mt-px" />
            {{ $t('checkout.walletNote') }}
          </p>
        </div>
      </div>

      <button
        type="submit"
        :disabled="isSubmitting || form.paymentMethod === 'card'"
        class="w-full bg-olive text-beige py-3.5 rounded-full font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
      >
        {{ isSubmitting ? $t('checkout.placing') : $t('checkout.placeOrder') }}
      </button>
      <p class="text-xs text-taupe text-center -mt-2">
        <template v-for="(part, index) in agreeParts" :key="index">
          <NuxtLink v-if="part === '{terms}'" to="/terms" target="_blank" class="underline hover:text-gold">{{ $t('checkout.terms') }}</NuxtLink>
          <NuxtLink v-else-if="part === '{returns}'" to="/returns" target="_blank" class="underline hover:text-gold">{{ $t('checkout.returnsPolicy') }}</NuxtLink>
          <template v-else>{{ part }}</template>
        </template>
      </p>
    </form>
  </div>
</template>

<script setup>
const cart = useCartStore();
const user = useSupabaseUser();
const toast = useToastStore();
const { t, price, cartItemName, governorateName, settingText } = useLang();
const isSubmitting = ref(false);
const phoneError = ref("");
useSeoMeta({ title: () => t("checkout.title"), robots: "noindex" });
const storeSettings = useStoreSettings();
const paymentMethods = computed(() => enabledPaymentMethods(storeSettings.value));
const branchAddress = computed(() => settingText('address'));

const { data: shippingSettings } = await useFetch('/api/shipping-settings', { key: 'shipping-settings' });

// "By placing your order you agree to our {terms} and {returns}." with the two parts as links.
const agreeParts = computed(() =>
  t("checkout.agree", { terms: "\u0000{terms}\u0000", returns: "\u0000{returns}\u0000" }).split("\u0000").filter(Boolean)
);

const form = ref({
  customerName: "",
  phone: "",
  governorate: "",
  area: "",
  address: "", // the street
  building: "",
  floor: "",
  apartment: "",
  notes: "",
  paymentMethod: "",
});

// Building is required; floor and apartment aren't (houses and villas have neither).
const buildingParts = [
  { key: "building", required: true },
  { key: "floor", required: false },
  { key: "apartment", required: false },
];

const addressError = ref({ field: "", message: "" });
function clearAddressError(field) {
  if (addressError.value.field === field) addressError.value = { field: "", message: "" };
}

// A new governorate empties an area picked from the old one's list.
watch(() => form.value.governorate, (next, previous) => {
  const area = form.value.area;
  const inList = (gov) => areasFor(gov, shippingSettings.value).some(([ar, en]) => ar === area || en === area);
  if (area && previous && inList(previous) && !inList(next)) form.value.area = "";
});

// The parts the order is saved with; the area is kept in Arabic when it was picked from the list.
const addressParts = () => cleanAddressParts({
  area: areaInArabic(form.value.governorate, form.value.area, shippingSettings.value),
  street: form.value.address,
  building: form.value.building,
  floor: form.value.floor,
  apartment: form.value.apartment,
});

// This device remembers the last address in parts, so the next order fills them back in.
const SAVED_ADDRESS_KEY = "saadawy-address";
function rememberAddress() {
  try {
    const { governorate, area, address, building, floor, apartment } = form.value;
    localStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify({ governorate, area, address, building, floor, apartment }));
  } catch {
    // private mode etc.: nothing to remember
  }
}
function restoreAddress() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_ADDRESS_KEY) || "null");
    if (!saved || typeof saved !== "object") return false;
    form.value.governorate ||= saved.governorate || "";
    for (const key of ["area", "address", "building", "floor", "apartment"]) {
      form.value[key] ||= typeof saved[key] === "string" ? saved[key] : "";
    }
    return true;
  } catch {
    return false;
  }
}

const couponCode = ref("");
const appliedCoupon = ref(null);
const couponError = ref("");
const isApplyingCoupon = ref(false);

const afterDiscount = computed(() => {
  return appliedCoupon.value
    ? Math.max(0, cart.subtotal - appliedCoupon.value.discount)
    : cart.subtotal;
});

const shippingFee = computed(() => {
  return estimateShipping(form.value.governorate, afterDiscount.value, shippingSettings.value, form.value.area) ?? 0;
});

// Purchase voucher: pays like money, after the coupon and for the delivery fee too (the server works it out the same way).
const voucherCode = ref("");
const appliedVoucher = ref(null);
const voucherError = ref("");
const isApplyingVoucher = ref(false);
const voucherAmount = computed(() => (appliedVoucher.value ? voucherPays(appliedVoucher.value.amount, afterDiscount.value + shippingFee.value) : 0));
const voucherLeftover = computed(() => (appliedVoucher.value ? appliedVoucher.value.amount - voucherAmount.value : 0));

const finalTotal = computed(() => {
  return Math.round((afterDiscount.value + shippingFee.value - voucherAmount.value) * 100) / 100;
});

onMounted(async () => {
  const restored = restoreAddress();
  if (!user.value) return;

  // Name and phone from My Account (pages/account), then the last order.
  const meta = user.value.user_metadata ?? {};
  form.value.customerName ||= customerDisplayName(meta);
  form.value.phone ||= customerPhone(meta);

  try {
    const { orders } = await $fetch("/api/account/orders", { query: { limit: 1 } });
    const lastOrder = orders[0];
    if (lastOrder) {
      form.value.phone ||= lastOrder.phone || "";
      if (!restored) {
        form.value.governorate ||= lastOrder.governorate || "";
        // Orders from before the address had parts: their free text goes in the street box.
        if (!/عمارة /.test(lastOrder.address || "")) form.value.address ||= lastOrder.address || "";
      }
    }
  } catch {
    // prefill is a convenience; the form still works empty
  }
});

async function handleApplyVoucher() {
  if (!voucherCode.value.trim() || isApplyingVoucher.value) return;
  voucherError.value = "";
  isApplyingVoucher.value = true;
  try {
    appliedVoucher.value = await $fetch("/api/vouchers/validate", { method: "POST", body: { code: voucherCode.value } });
    voucherCode.value = appliedVoucher.value.code;
  } catch (error) {
    voucherError.value = apiErrorMessage(error, t);
  } finally {
    isApplyingVoucher.value = false;
  }
}

function removeVoucher() {
  appliedVoucher.value = null;
  voucherCode.value = "";
  voucherError.value = "";
}

async function handleApplyCoupon() {
  couponError.value = "";
  // A voucher typed in the coupon box goes to its own box.
  if (looksLikeVoucher(couponCode.value) && !appliedVoucher.value) {
    voucherCode.value = couponCode.value;
    couponCode.value = "";
    return handleApplyVoucher();
  }
  isApplyingCoupon.value = true;

  try {
    const result = await $fetch("/api/coupons/validate", {
      method: "POST",
      body: { code: couponCode.value.trim(), subtotal: cart.subtotal, phone: form.value.phone },
    });
    appliedCoupon.value = result;
  } catch (error) {
    couponError.value = apiErrorMessage(error, t);
  } finally {
    isApplyingCoupon.value = false;
  }
}

function removeCoupon() {
  appliedCoupon.value = null;
  couponCode.value = "";
  couponError.value = "";
}

// Mobile wallet / InstaPay: the transfer screenshot, sent right after the order is saved.
const transferAccounts = useTransferAccounts();
const proofFile = ref(null);
const proofSender = ref("");
const proofChannel = ref("");
const proofAmount = ref("");

// What the success page shows (and the card flow's WhatsApp message uses) after the cart is cleared.
function saveLastOrder(order, extra = {}) {
  rememberMyOrder(order.order_number, normalizePhone(form.value.phone))
  sessionStorage.setItem('lastOrder', JSON.stringify({
    orderNumber: order.order_number,
    customerName: form.value.customerName,
    phone: form.value.phone,
    address: order.address || composeAddress(addressParts()),
    paymentMethod: form.value.paymentMethod,
    items: cart.items,
    discount: appliedCoupon.value?.discount || 0,
    voucherAmount: order.voucher_amount || 0,
    shippingFee: form.value.governorate ? shippingFee.value : null,
    total: order.total,
    ...extra
  }))
}

// A signed-in customer without a name/phone in My Account keeps the ones from this order for next time.
const supabase = useSupabaseClient()
function rememberDetails() {
  if (!user.value) return
  const meta = user.value.user_metadata ?? {}
  const data = {}
  if (!meta.display_name && form.value.customerName.trim()) data.display_name = form.value.customerName.replace(/s+/g, ' ').trim().slice(0, 60)
  if (!customerPhone(meta)) data.phone = normalizePhone(form.value.phone)
  if (Object.keys(data).length) supabase.auth.updateUser({ data }).catch(() => {}) // a convenience only
}

async function handleSubmit() {
  // Card is paid at the branch only (the note under the choice says so).
  if (form.value.paymentMethod === 'card') return

  // Same rule the server uses (shared/utils/phone.ts), so the customer hears about it right away.
  if (!isEgyptianMobile(form.value.phone)) {
    phoneError.value = t('errors.phoneInvalid')
    document.getElementById('checkout-phone')?.focus()
    return
  }

  // Same rule the server uses (shared/utils/address.ts).
  const missing = missingAddressPart(addressParts())
  if (missing) {
    addressError.value = { field: missing, message: t(`errors.${missing}`) }
    document.getElementById(`checkout-${missing}`)?.focus()
    return
  }

  // A voucher typed but never applied: apply it and show the new total before anything is ordered.
  if (voucherCode.value.trim() && !appliedVoucher.value) {
    await handleApplyVoucher()
    document.getElementById('checkout-voucher')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (appliedVoucher.value) toast.success(t('checkout.voucher.review'))
    return
  }

  isSubmitting.value = true

  try {
    const { order } = await $fetch('/api/orders', {
      method: 'POST',
      body: {
        customerName: form.value.customerName,
        phone: form.value.phone,
        governorate: form.value.governorate,
        address: addressParts(),
        paymentMethod: form.value.paymentMethod,
        notes: form.value.notes.trim() || undefined,
        items: cart.items,
        total: cart.subtotal,
        couponCode: appliedCoupon.value?.code || undefined,
        voucherCode: appliedVoucher.value?.code || undefined
      }
    })
    rememberAddress()
    rememberDetails()

    if (form.value.paymentMethod === 'card') {
      try {
        const { clientSecret } = await $fetch('/api/checkout/create-payment', {
          method: 'POST',
          body: {
            orderNumber: order.order_number
          }
        })

        const config = useRuntimeConfig()
        saveLastOrder(order)
        cart.clearCart()
        window.location.href = `https://accept.paymob.com/unifiedcheckout/?publicKey=${config.public.paymobPublicKey}&clientSecret=${clientSecret}`
        return
      } catch (paymentError) {
        toast.error(t('checkout.cardFailed', { order: order.order_number }))
        console.error(paymentError)
        return
      }
    }

    // Cash on delivery / mobile wallet / InstaPay: the success page shows the order and,
    // for transfers, where to pay and a place to send the screenshot if it wasn't sent here.
    let proofSent = false
    if (form.value.paymentMethod === 'bank_transfer' && proofFile.value && order.total > 0) {
      try {
        await uploadPaymentProof({ orderNumber: order.order_number, phone: form.value.phone, file: proofFile.value, channel: proofChannel.value, sender: proofSender.value, amount: proofAmount.value })
        proofSent = true
      } catch (proofError) {
        // The order is saved; the success page offers the upload again.
        toast.error(t('checkout.proof.failed'))
        console.error(proofError)
      }
    }
    saveLastOrder(order, { proofSent, proofChannel: proofChannel.value, proofSender: proofSender.value, proofAmount: proofAmount.value })
    cart.clearCart()
    await navigateTo({
      path: '/checkout/success',
      query: { placed: 'true', order: order.order_number, method: form.value.paymentMethod }
    })
  } catch (error) {
    // The voucher was used somewhere else meanwhile: take it off, so the total shown is the real one.
    if (String(error?.data?.data?.code ?? '').startsWith('voucher')) {
      removeVoucher()
      voucherError.value = apiErrorMessage(error, t)
    }
    toast.error(apiErrorMessage(error, t))
    console.error(error)
  } finally {
    isSubmitting.value = false
  }
}
</script>
