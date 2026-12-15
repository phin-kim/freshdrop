import { Loader2, Mail, RefreshCw, Store } from 'lucide-react';
import { useMemo, useState } from 'react';

import type {
    HubSlug,
    Product,
    ProductSource,
} from '../../../../../shared/sharedTypes';
import { generateProductSku } from '../../../Helpers/functions';
import {
    STORE_LOCATION_PRESETS,
    storesForHub,
} from '../../../Helpers/storePresets';
import { HUB_PRESETS, hubForStore } from '../../../Helpers/storePresets';
import { useUpdateInventory } from '../../../Hooks/adminSynchronization';
import { adminAPI } from '../../../Library/api';
import { useAdminStore } from '../../../Store/adminStore';
import handleApiError from '../../../Utils/apiError';
import createClientLogger from '../../../Utils/clientLogger';

const log = createClientLogger('AdminComponents.ts');

interface InventoryEmailResponse {
    data?: {
        wouldSendTo?: number;
        sent?: number;
        failed?: number;
    };
}

export function InventoryEmailButton() {
    const [showModal, setShowModal] = useState(false);
    const [headline, setHeadline] = useState(
        'Fresh stock just landed at FreshDrop!'
    );
    const [recipientCount, setRecipientCount] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [hasSent, setHasSent] = useState(false);
    const [notice, setNotice] = useState<{
        message: string;
        isError: boolean;
    } | null>(null);

    const handlePreview = async () => {
        setIsLoading(true);
        setNotice(null);
        setRecipientCount(null);
        try {
            const response = await adminAPI.post<InventoryEmailResponse>(
                '/admin/inventory-email/send',
                { headline, dryRun: true }
            );
            const count = response.data.data?.wouldSendTo;
            if (typeof count !== 'number') {
                throw new Error(
                    'The server returned an invalid recipient count.'
                );
            }
            setRecipientCount(count);
            setNotice({
                message: `You are about to email ${count} opted-in users.`,
                isError: false,
            });
        } catch (error) {
            handleApiError(error, (message) => {
                setNotice({ message, isError: true });
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSend = async () => {
        setIsLoading(true);
        setNotice(null);
        try {
            const response = await adminAPI.post<InventoryEmailResponse>(
                '/admin/inventory-email/send',
                { headline, dryRun: false }
            );
            const result = response.data.data;
            if (typeof result?.sent !== 'number') {
                throw new Error('The server returned an invalid send result.');
            }
            setHasSent(true);
            setNotice({
                message:
                    typeof result.failed === 'number' && result.failed > 0
                        ? `Sent to ${result.sent} users; ${result.failed} emails failed.`
                        : `Success! Emails sent to ${result.sent} users.`,
                isError: false,
            });
        } catch (error) {
            handleApiError(error, (message) => {
                setNotice({ message, isError: true });
            });
        } finally {
            setIsLoading(false);
        }
    };

    const openModal = () => {
        setShowModal(true);
        setHasSent(false);
        void handlePreview();
    };

    return (
        <>
            <button
                type="button"
                onClick={openModal}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#006e1c] transition-all hover:bg-emerald-50"
            >
                <Mail size={14} />
                <span>Notify Customers</span>
            </button>

            {showModal && (
                <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/50 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="inventory-email-title"
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                    >
                        <h2
                            id="inventory-email-title"
                            className="mb-4 text-xl font-bold text-slate-900"
                        >
                            Send Marketing Email
                        </h2>

                        <label
                            htmlFor="inventory-email-headline"
                            className="mb-2 block text-sm text-gray-700"
                        >
                            Headline
                        </label>
                        <input
                            id="inventory-email-headline"
                            type="text"
                            value={headline}
                            onChange={(event) =>
                                setHeadline(event.target.value)
                            }
                            className="mb-4 w-full rounded border p-2"
                        />

                        {notice && (
                            <div
                                role={notice.isError ? 'alert' : 'status'}
                                className={`mb-4 rounded p-3 text-sm ${
                                    notice.isError
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-blue-100 text-blue-800'
                                }`}
                            >
                                {notice.message}
                            </div>
                        )}

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                disabled={isLoading}
                                className="rounded bg-gray-100 px-4 py-2 text-gray-600 hover:bg-gray-200 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSend}
                                disabled={
                                    isLoading ||
                                    recipientCount === null ||
                                    hasSent
                                }
                                className="flex items-center gap-2 rounded bg-[#006e1c] px-4 py-2 text-white hover:bg-[#005313] disabled:opacity-50"
                            >
                                {isLoading ? (
                                    <Loader2
                                        size={16}
                                        className="animate-spin"
                                    />
                                ) : (
                                    'Confirm & Send'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export function EditProductsModal({
    editingProduct,
    setEditingProduct,
    //hubSlug,
}: {
    //hubSlug: string;
    editingProduct: Product | null;
    setEditingProduct: React.Dispatch<React.SetStateAction<Product | null>>;
}) {
    const handleProductDataChange = useAdminStore(
        (state) => state.handleProductDataChange
    );
    const setProductData = useAdminStore((state) => state.setProductData);
    // 🟢 HUB STATE: Derive initial hub from the product, fallback to 'juja'

    const { mutate: updateInventory, isPending: updatePending } =
        useUpdateInventory();
    const productData = useAdminStore((state) => state.productData);
    //const syncProduct = useAdminStore((state) => state.syncProduct);
    const [activeHub, setActiveHub] = useState<HubSlug>(
        () => hubForStore(productData.storeSlug) ?? 'juja'
    );
    //const setEditingProduct = useAdminStore((state) => state.setEditingProduct);
    //const isLoading = useAdminStore((state) => state.isLoading);
    const computedSku = useMemo(
        () =>
            generateProductSku(
                productData.name,
                productData.storeSlug,
                productData.quantityText
            ),
        [productData.name, productData.storeSlug, productData.quantityText]
    );
    const handleSubmit = async (
        event: React.ChangeEvent<HTMLFormElement>
    ): Promise<void> => {
        // 🟢 This stops the browser from doing a hard page refresh!
        event.preventDefault();

        //await syncProduct(computedSku);
        updateInventory(
            {
                productData,
                sku: computedSku,
                productId: editingProduct?.id,
            },
            {
                onSuccess: () => {
                    setEditingProduct(null);
                },
            }
        );
    };
    const handleHubChange = (hub: HubSlug) => {
        setActiveHub(hub);
        const firstStoreInHub = storesForHub(hub)[0];
        if (firstStoreInHub) {
            setProductData({
                ...productData,
                storeSlug: firstStoreInHub.id,
                sourcingType: firstStoreInHub.sourcingType,
                hubSlug: hub,
            });
        }
    };
    const handleSelectStoreSource = (source: ProductSource) => {
        const preset = STORE_LOCATION_PRESETS.find((p) => p.id === source);
        if (!preset) return;
        setProductData({
            ...productData,
            storeSlug: source,
            sourcingType: preset.sourcingType,
            hubSlug: preset.hubId,
        });
    };
    // const handleSelectStoreSource = (source: ProductSource) => {
    //     const sourcingType: 'OPEN_MARKET' | 'SUPERMARKET' =
    //         source === 'OPEN_MARKET' ? 'OPEN_MARKET' : 'SUPERMARKET';
    //     setProductData({
    //         ...productData,
    //         storeSlug: source,
    //         sourcingType: sourcingType,
    //     });
    // };
    return (
        <>
            <div className="animate-fade-in fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
                    <div className="flex items-center justify-between bg-[#006e1c] p-5 text-white">
                        <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-2xl">
                                edit_note
                            </span>
                            <div>
                                <h3 className="text-base leading-none font-bold">
                                    Modify Farm Item
                                </h3>
                                <span className="mt-1 block text-[10px] font-bold tracking-widest text-emerald-100 uppercase">
                                    Live catalog adjustments
                                </span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setEditingProduct(null)}
                            className="cursor-pointer text-white transition-colors hover:text-slate-100 focus:outline-none"
                        >
                            <span className="material-symbols-outlined text-2xl">
                                close
                            </span>
                        </button>
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        className="max-h-[80vh] space-y-4 overflow-y-auto p-6"
                    >
                        {/* Name */}
                        <div className="space-y-1">
                            <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                Product Name
                            </label>
                            <input
                                type="text"
                                name="name"
                                required
                                value={productData.name}
                                onChange={handleProductDataChange}
                                className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                            />
                        </div>

                        {/* Grid block */}
                        <div className="grid grid-cols-2 gap-3.5">
                            {/* Category */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Category
                                </label>
                                <select
                                    value={productData.category}
                                    name="category"
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none"
                                >
                                    <option value="Fruits">Fruits</option>
                                    <option value="Vegetables">
                                        Vegetables
                                    </option>
                                    <option value="Dairy">Dairy</option>
                                    <option value="Bakery">Bakery</option>
                                    <option value="Household">Household</option>
                                    <option value="Meats">Meats</option>
                                    <option value="Cereals">Cereals</option>
                                    <option value="Drinks">Drinks</option>
                                    <option value="Spices">Spices</option>
                                </select>
                            </div>

                            {/* SKU Code (Auto preview) */}
                            <div className="space-y-1">
                                <label className="flex items-center gap-1 text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    SKU Code
                                    <span
                                        className="material-symbols-outlined text-primary text-xs"
                                        title="Automatically determined by capitalized item name & category with JUJA_MKT_ prefix"
                                    >
                                        info
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    value={computedSku}
                                    className="w-full rounded-xl border bg-slate-100 px-3 py-2 font-mono text-xs text-slate-500 outline-none select-all"
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-1.5">
                            <span className="px-2 text-[10px] font-black tracking-wider text-stone-500 uppercase">
                                Hub
                            </span>
                            {HUB_PRESETS.map((hub) => (
                                <button
                                    key={hub.id}
                                    type="button"
                                    onClick={() => handleHubChange(hub.id)}
                                    className={`flex-1 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                        activeHub === hub.id
                                            ? 'bg-[#006e1c] text-white shadow-sm'
                                            : 'text-stone-700 hover:bg-stone-200/60'
                                    }`}
                                >
                                    {hub.name}
                                </button>
                            ))}
                        </div>

                        <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50 p-3.5">
                            <div>
                                <label className="mb-1.5 block flex items-center gap-1.5 text-xs font-bold tracking-wider text-stone-700 uppercase">
                                    <Store className="h-3.5 w-3.5 text-emerald-700" />
                                    Sourcing Store Source *
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {storesForHub(activeHub).map((preset) => {
                                        const isSelected =
                                            productData.storeSlug === preset.id;
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() =>
                                                    handleSelectStoreSource(
                                                        preset.id
                                                    )
                                                }
                                                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                                                    isSelected
                                                        ? `bg-white shadow-xs ${preset.accentBorder} border-2`
                                                        : 'border-stone-200 bg-white/80 hover:border-stone-300'
                                                }`}
                                            >
                                                <img
                                                    src={preset.logo}
                                                    alt={preset.name}
                                                    className="h-7 w-7 rounded-full border border-stone-200 object-cover"
                                                />
                                                <div>
                                                    <p className="text-xs leading-tight font-bold text-stone-900">
                                                        {preset.name}
                                                    </p>
                                                    <span className="block text-[9px] text-stone-500">
                                                        {preset.badge}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                        {/* Pricing Grid */}
                        <div className="grid grid-cols-2 gap-3.5">
                            {/* Local Price */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Local price (KSh)
                                </label>
                                <input
                                    type="number"
                                    name="localPrice"
                                    min={1}
                                    step="1"
                                    required
                                    value={productData.localPrice}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Base Price (KSh)
                                </label>
                                <input
                                    type="number"
                                    name="basePrice"
                                    min={1}
                                    step="1"
                                    required
                                    value={productData.basePrice}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>
                        </div>

                        {/* Quantity Text & Image */}
                        <div className="grid grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Quantity text description
                                </label>
                                <input
                                    type="text"
                                    name="quantityText"
                                    required
                                    placeholder="e.g. 1kg, Greenhouse"
                                    value={productData.quantityText}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Stock quantity units
                                </label>
                                <input
                                    type="number"
                                    name="stock"
                                    min={0}
                                    required
                                    value={productData.stock}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>
                        </div>

                        {/* Image URL input and live preview */}
                        <div className="space-y-1">
                            <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                Product Image URL
                            </label>
                            <div className="flex items-center gap-3">
                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                                    <img
                                        src={productData.image}
                                        alt={`${productData.name || 'Product'} preview`}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <input
                                    type="url"
                                    name="image"
                                    placeholder="Paste high-res image link..."
                                    value={productData.image}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-xs outline-none focus:bg-white"
                                />
                            </div>
                        </div>

                        {/* Quick Checklist flags */}
                        <div className="flex flex-wrap gap-4 rounded-xl border bg-slate-50 p-3 text-xs font-semibold text-slate-700">
                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="checkbox"
                                    name="isOrganic"
                                    checked={productData.isOrganic}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-[#006e1c]"
                                />
                                <span>Certified Organic Produce</span>
                            </label>

                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="checkbox"
                                    name="isSeasonal"
                                    checked={productData.isSeasonal}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-[#006e1c]"
                                />
                                <span>Seasonal Specials Item</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-red-700 select-none">
                                <input
                                    type="checkbox"
                                    name="isOnOffer"
                                    checked={!!productData.isOnOffer}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-red-600"
                                />
                                <span>On Offer / Discount</span>
                            </label>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-3">
                            <button
                                type="button"
                                onClick={() => setEditingProduct(null)}
                                className="flex-1 cursor-pointer rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-800 transition-all hover:bg-slate-200"
                            >
                                Discard Changes
                            </button>
                            <button
                                type="submit"
                                disabled={updatePending}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#006e1c] py-2.5 text-xs font-bold text-white shadow-lg transition-all hover:bg-[#005313]"
                            >
                                {updatePending && (
                                    <RefreshCw
                                        size={12}
                                        className="animate-spin"
                                    />
                                )}
                                <span>Save Inventory Edits</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </>
    );
}
export function AddProductsModal({
    setIsAddOpen,
    //hubSlug,
}: {
    //hubSlug: string;
    setIsAddOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
    //const syncProduct = useAdminStore((state) => state.syncProduct);
    //const isLoading = useAdminStore((state) => state.isLoading);
    const productData = useAdminStore((state) => state.productData);
    const setProductData = useAdminStore((state) => state.setProductData);
    const { mutate: updateInventory, isPending: addPending } =
        useUpdateInventory();
    const handleProductDataChange = useAdminStore(
        (state) => state.handleProductDataChange
    );
    const [activeHub, setActiveHub] = useState<HubSlug>(
        () => hubForStore(productData.storeSlug) ?? 'juja'
    );
    const computedSku = useMemo(
        () =>
            generateProductSku(
                productData.name,
                productData.storeSlug,
                productData.quantityText
            ),
        [productData.name, productData.storeSlug, productData.quantityText]
    );
    const handleSubmit = async (
        event: React.ChangeEvent<HTMLFormElement>
    ): Promise<void> => {
        // 🟢 This stops the browser from doing a hard page refresh!
        event.preventDefault();
        log.debug('Product data as we are submmiting the data', {
            data: productData,
        });
        updateInventory(
            {
                productData,
                sku: computedSku,
            },
            {
                onSuccess: () => {
                    setIsAddOpen(false);
                },
            }
        );
    };
    const handleHubChange = (hub: HubSlug) => {
        setActiveHub(hub);
        const firstStoreInHub = storesForHub(hub)[0];
        if (firstStoreInHub) {
            setProductData({
                ...productData,
                storeSlug: firstStoreInHub.id,
                sourcingType: firstStoreInHub.sourcingType,
                hubSlug: hub,
            });
        }
    };

    // 🟢 HANDLER: Switch Stores
    const handleSelectStoreSource = (source: ProductSource) => {
        const preset = STORE_LOCATION_PRESETS.find((p) => p.id === source);
        if (!preset) return;
        setProductData({
            ...productData,
            storeSlug: source,
            sourcingType: preset.sourcingType,
            hubSlug: preset.hubId,
        });
    };
    return (
        <>
            <div className="animate-fade-in fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
                    <div className="flex items-center justify-between bg-[#006e1c] p-5 text-white">
                        <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-2xl">
                                add_shopping_cart
                            </span>
                            <div>
                                <h3 className="text-base leading-none font-bold">
                                    Catalog New Product
                                </h3>
                                <span className="mt-1 block text-[10px] font-bold tracking-widest text-emerald-100 uppercase">
                                    Add to metropolitan database
                                </span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsAddOpen(false)}
                            className="cursor-pointer text-white transition-colors hover:text-slate-100 focus:outline-none"
                        >
                            <span className="material-symbols-outlined text-2xl">
                                close
                            </span>
                        </button>
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        className="max-h-[80vh] space-y-4 overflow-y-auto p-6"
                    >
                        {/* Name */}
                        <div className="space-y-1">
                            <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                Product Name
                            </label>
                            <input
                                type="text"
                                name="name"
                                required
                                placeholder="e.g. Red Grapes, Sweet Bananas"
                                value={productData.name}
                                onChange={handleProductDataChange}
                                className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                            />
                        </div>

                        {/* Grid block */}
                        <div className="grid grid-cols-2 gap-3.5">
                            {/* Category */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Category
                                </label>
                                <select
                                    value={productData.category}
                                    name="category"
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none"
                                >
                                    <option value="Fruits">Fruits</option>
                                    <option value="Vegetables">
                                        Vegetables
                                    </option>
                                    <option value="Dairy">Dairy</option>
                                    <option value="Bakery">Bakery</option>
                                    <option value="Household">Household</option>
                                    <option value="Meats">Meats</option>
                                    <option value="Cereals">Cereals</option>
                                    <option value="Drinks">Drinks</option>
                                    <option value="Spices">Spices</option>
                                </select>
                            </div>

                            {/* SKU Code (Auto preview) */}
                            <div className="space-y-1">
                                <label className="flex items-center gap-1 text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    SKU Code
                                    <span
                                        className="material-symbols-outlined text-primary text-xs"
                                        title="Automatically determined by capitalized item name & category with JUJA_MKT_ prefix"
                                    >
                                        info
                                    </span>
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    value={computedSku}
                                    className="w-full rounded-xl border bg-slate-100 px-3 py-2 font-mono text-xs text-slate-500 outline-none select-all"
                                    placeholder="Auto-generated SKU"
                                />
                            </div>
                        </div>

                        {/* 3. Picture & Image Preview */}
                        <div>
                            <label className="mb-1 block text-xs font-bold tracking-wider text-stone-700 uppercase">
                                Product Picture / Image URL *
                            </label>
                            <div className="flex items-center gap-3">
                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                                    <img
                                        src={productData.image}
                                        alt="Preview"
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <div className="flex-1 space-y-1.5">
                                    <input
                                        type="url"
                                        required
                                        name="image"
                                        value={productData.image}
                                        onChange={handleProductDataChange}
                                        placeholder="https://images.unsplash.com/..."
                                        className="w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                                    />
                                    {/*<div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-medium text-stone-400">
                                            Quick presets:
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormImage(
                                                    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=400'
                                                )
                                            }
                                            className="cursor-pointer rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700 hover:bg-stone-200"
                                        >
                                            Bakery
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormImage(
                                                    'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&q=80&w=400'
                                                )
                                            }
                                            className="cursor-pointer rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700 hover:bg-stone-200"
                                        >
                                            Butchery
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormImage(
                                                    'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=400'
                                                )
                                            }
                                            className="cursor-pointer rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700 hover:bg-stone-200"
                                        >
                                            Greens
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setFormImage(
                                                    'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&q=80&w=400'
                                                )
                                            }
                                            className="cursor-pointer rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700 hover:bg-stone-200"
                                        >
                                            Dairy
                                        </button>
                                    </div>*/}
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-1.5">
                            <span className="px-2 text-[10px] font-black tracking-wider text-stone-500 uppercase">
                                Hub
                            </span>
                            {HUB_PRESETS.map((hub) => (
                                <button
                                    key={hub.id}
                                    type="button"
                                    onClick={() => handleHubChange(hub.id)}
                                    className={`flex-1 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                        activeHub === hub.id
                                            ? 'bg-[#006e1c] text-white shadow-sm'
                                            : 'text-stone-700 hover:bg-stone-200/60'
                                    }`}
                                >
                                    {hub.name}
                                </button>
                            ))}
                        </div>
                        <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-stone-50 p-3.5">
                            <div>
                                <label className="mb-1.5 block flex items-center gap-1.5 text-xs font-bold tracking-wider text-stone-700 uppercase">
                                    <Store className="h-3.5 w-3.5 text-emerald-700" />
                                    Sourcing Store Source *
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    {storesForHub(activeHub).map((preset) => {
                                        const isSelected =
                                            productData.storeSlug === preset.id;
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() =>
                                                    handleSelectStoreSource(
                                                        preset.id
                                                    )
                                                }
                                                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                                                    isSelected
                                                        ? `bg-white shadow-xs ${preset.accentBorder} border-2`
                                                        : 'border-stone-200 bg-white/80 hover:border-stone-300'
                                                }`}
                                            >
                                                <img
                                                    src={preset.logo}
                                                    alt={preset.name}
                                                    className="h-7 w-7 rounded-full border border-stone-200 object-cover"
                                                />
                                                <div>
                                                    <p className="text-xs leading-tight font-bold text-stone-900">
                                                        {preset.name}
                                                    </p>
                                                    <span className="block text-[9px] text-stone-500">
                                                        {preset.badge}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                        {/* Pricing Grid */}
                        <div className="grid grid-cols-2 gap-3.5">
                            {/* Local Price */}
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Local price (KSh)
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    step="1"
                                    name="localPrice"
                                    required
                                    value={productData.localPrice}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Base Price (KSh)
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    step="1"
                                    name="basePrice"
                                    required
                                    value={productData.basePrice}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>
                        </div>

                        {/* Quantity Text & Image */}
                        <div className="grid grid-cols-2 gap-3.5">
                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Quantity text description
                                </label>
                                <input
                                    type="text"
                                    name="quantityText"
                                    required
                                    placeholder="e.g. 500g, Pack"
                                    value={productData.quantityText}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="block text-[10px] font-black tracking-wider text-[#3e4a41] uppercase">
                                    Stock quantity units
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    required
                                    value={productData.stock}
                                    onChange={handleProductDataChange}
                                    className="w-full rounded-xl border bg-slate-50 px-3 py-2 text-sm outline-none focus:bg-white"
                                />
                            </div>
                        </div>

                        {/* Image URL input */}

                        {/* Quick Checklist flags */}
                        <div className="flex flex-wrap gap-4 rounded-xl border bg-slate-50 p-3 text-xs font-semibold text-slate-700">
                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="checkbox"
                                    name="isOrganic"
                                    checked={productData.isOrganic}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-[#006e1c]"
                                />
                                <span>Certified Organic Produce</span>
                            </label>

                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="checkbox"
                                    name="isSeasonal"
                                    checked={productData.isSeasonal}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-[#006e1c]"
                                />
                                <span>Seasonal Specials Item</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-red-700 select-none">
                                <input
                                    type="checkbox"
                                    name="isOnOffer"
                                    checked={!!productData.isOnOffer}
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 rounded accent-red-600"
                                />
                                <span>On Offer / Discount</span>
                            </label>
                            {/*<label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="radio"
                                    name="sourcingType" // Group name matches your state key
                                    value="OPEN_MARKET" // Value sent when selected
                                    checked={
                                        productData.sourcingType ===
                                        'OPEN_MARKET'
                                    }
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 accent-[#006e1c]"
                                />
                                <span>Open Market</span>
                            </label>

                            <label className="flex cursor-pointer items-center gap-2 select-none">
                                <input
                                    type="radio"
                                    name="sourcingType"
                                    value="SUPERMARKET"
                                    checked={
                                        productData.sourcingType ===
                                        'SUPERMARKET'
                                    }
                                    onChange={handleProductDataChange}
                                    className="h-4.5 w-4.5 accent-[#006e1c]"
                                />
                                <span>Supermarket</span>
                            </label>*/}
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-3">
                            <button
                                type="button"
                                onClick={() => setIsAddOpen(false)}
                                className="flex-1 cursor-pointer rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-800 transition-all hover:bg-slate-200"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={addPending}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#006e1c] py-2.5 text-xs font-bold text-white shadow-lg transition-all hover:bg-[#005313]"
                            >
                                {addPending && (
                                    <RefreshCw
                                        size={12}
                                        className="animate-spin"
                                    />
                                )}
                                <span>Create Item Record</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </>
    );
}
