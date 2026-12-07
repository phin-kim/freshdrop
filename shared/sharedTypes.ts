export interface CartItem {
    product: Product;

    quantity: number;
}
export type HubSlug = 'juja' | 'machakos';

export type ProductSource =
    | 'QUICKMART_MACHAKOS'
    | 'NAIVAS_MACHAKOS'
    | 'MACHAKOS_OPEN_MARKET'
    | 'JUJA_OPEN_MARKET'
    | 'CITADEL_JUJA'
    | 'TAMU_WHOLESALERS_MACHAKOS'
    | 'all';
export interface StoreConfigItem {
    id: string;
    storeId: string;
    productId: string;
    status: string;
    price: string | number;
    store?: {
        id: string;
        name: string;
        slug: string;
    };
}
export interface Product {
    id: string;
    name: string;
    storeId: string;
    storeSlug: ProductSource;
    category:
        | 'Fruits'
        | 'Vegetables'
        | 'Dairy'
        | 'Bakery'
        | 'Household'
        | 'Cereals'
        | 'Meats';
    localPrice: number; // in Shillings (sh)
    quantityText: string;
    inStock: boolean;
    sourcingType: 'OPEN_MARKET' | 'SUPERMARKET';
    hubId?: string;
    hubSlug?: string;
    image?: string;
    rating?: number;
    isOrganic?: boolean;
    isSeasonal?: boolean;
    isOnOffer?: boolean;
    sku: string;
    stock?: number;
    basePrice: number;
    storeConfigs?: StoreConfigItem[];
}
export type OrderStatus =
    | 'PENDING'
    | 'PAID'
    | 'ASSIGNED'
    | 'PICKED_UP'
    | 'DELIVERY_COMPLETED'
    | 'CANCELLED';
export type TransactionType =
    | 'TOPUP'
    | 'REFUND'
    | 'PURCHASE'
    | 'WITHDRAWAL'
    | 'ADMIN_CREDIT';
export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED';
export const categoryTabs = [
    'All',
    'Fruits',
    'Vegetables',
    'Dairy',
    'Bakery',
    'Household',
    'Meats',
    'Cereals',
    'Drinks',
    'Spices',
];
