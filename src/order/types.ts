interface RequestedItem {
  id: number
  clientName: string
  quantity: number
  unit: string
}

export type Item = RequestedItem & (
  | {
      status: 'pending'
      supplierName: null
      supplierSku: null
      unitPriceKopecks: null
      lineTotalKopecks: null
      shippingEta: null
    }
  | {
      status: 'matched'
      supplierName: string
      supplierSku: string
      unitPriceKopecks: number
      lineTotalKopecks: number
      shippingEta: string | null
    }
)

export interface Payer {
  name: string
  inn: string
  kpp: string
  address: string
  email: string
  isFictional: true
  note: string
}

export interface Invoice {
  number: string
  filename: string
  url: string
  isTraining: true
  note: string
}

export interface Order {
  number: string
  paymentStatus: 'unpaid'
  currency: 'RUB'
  processedCount: number
  totalCount: number
  totalKopecks: number
  invoice: Invoice
  payer: Payer
  items: Item[]
  processingNote: string
}
