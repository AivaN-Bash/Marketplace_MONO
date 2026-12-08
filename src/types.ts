export type ProductColor = {
  name: string
  hex: string
}

export type Product = {
  id: string
  title: string
  description: string
  category: string
  price: number
  stock: number
  badge?: string
  featured: boolean
  image: string
  tone: string
  colors: ProductColor[]
  selectedColor?: string
}

export type ApiItem = {
  id: string
  title: string
  description: string | null
  category: string | null
  priceCents: number
  stockQty: number
  imageUrl: string
  badge: string | null
  featured: boolean
  published: boolean
  colors?: ProductColor[] | null
}

export type Customer = {
  id: string
  email: string
  displayName: string
}
