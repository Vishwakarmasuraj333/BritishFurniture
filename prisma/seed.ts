import { PrismaClient, StaffRoleCode, ProductStatus, DiscountType, BannerPlacement, CmsStatus } from "@prisma/client";
import { resolveDatabaseUrls } from "../src/lib/env";
import { hashPassword } from "../src/lib/security";
import { ALL_PERMISSIONS, ROLE_PERMISSION_MATRIX } from "../src/lib/permissions";

const { databaseUrl } = resolveDatabaseUrls();
const db = new PrismaClient(
  databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined
);

async function hashPwd(password: string) {
  return hashPassword(password);
}

async function main() {
  console.info("Seeding British Furniture development database...");

  // 1. Permissions & Roles
  for (const key of ALL_PERMISSIONS) {
    await db.permission.upsert({
      where: { key },
      create: { key, description: `Permission for ${key}` },
      update: {},
    });
  }

  const allPerms = await db.permission.findMany();
  const permByKey = new Map(allPerms.map((p) => [p.key, p.id]));

  const roleMeta: Record<StaffRoleCode, { name: string; description: string }> = {
    CUSTOMER: { name: "Customer", description: "Standard storefront customer" },
    SUPER_ADMIN: { name: "Super Admin", description: "Full system, staff, and security control" },
    ADMIN: { name: "Admin", description: "Full operational store management" },
    CATALOGUE_MANAGER: { name: "Catalogue Manager", description: "Products, categories, and inventory" },
    ORDER_MANAGER: { name: "Order Manager", description: "Orders, fulfilment, and refunds" },
    CUSTOMER_SUPPORT: { name: "Customer Support", description: "Enquiries, reviews, and read-only order lookup" },
    CONTENT_MANAGER: { name: "Content Manager", description: "Banners, CMS pages, and promotions" },
  };

  const roles = new Map<StaffRoleCode, string>();
  for (const code of Object.keys(roleMeta) as StaffRoleCode[]) {
    const role = await db.role.upsert({
      where: { code },
      create: {
        code,
        name: roleMeta[code].name,
        description: roleMeta[code].description,
      },
      update: {
        name: roleMeta[code].name,
        description: roleMeta[code].description,
      },
    });
    roles.set(code, role.id);

    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    const permKeys = ROLE_PERMISSION_MATRIX[code] ?? [];
    if (permKeys.length > 0) {
      await db.rolePermission.createMany({
        data: permKeys
          .map((k) => permByKey.get(k))
          .filter((id): id is string => Boolean(id))
          .map((permissionId) => ({ roleId: role.id, permissionId })),
      });
    }
  }

  // 2. Development Staff & Customer Accounts (clearly marked dev-only credentials)
  const devUsers: Array<{
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    roleCode: StaffRoleCode;
    companyName?: string;
  }> = [
    {
      email: "superadmin@britishfurnitures.local",
      password: "AdminDev!2026",
      firstName: "Eleanor",
      lastName: "Whitmore",
      roleCode: "SUPER_ADMIN",
    },
    {
      email: "catalogue@britishfurnitures.local",
      password: "CatalogueDev!2026",
      firstName: "Arthur",
      lastName: "Pendleton",
      roleCode: "CATALOGUE_MANAGER",
    },
    {
      email: "support@britishfurnitures.local",
      password: "SupportDev!2026",
      firstName: "Clara",
      lastName: "Bennett",
      roleCode: "CUSTOMER_SUPPORT",
    },
    {
      email: "content@britishfurnitures.local",
      password: "ContentDev!2026",
      firstName: "Oliver",
      lastName: "Hargreaves",
      roleCode: "CONTENT_MANAGER",
    },
    {
      email: "customer@britishfurnitures.local",
      password: "CustomerDev!2026",
      firstName: "James",
      lastName: "Thornton",
      roleCode: "CUSTOMER",
      companyName: "Thornton Architects Ltd",
    },
  ];

  for (const u of devUsers) {
    const hash = await hashPwd(u.password);
    await db.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        passwordHash: hash,
        firstName: u.firstName,
        lastName: u.lastName,
        companyName: u.companyName ?? null,
        roleId: roles.get(u.roleCode)!,
        emailVerifiedAt: new Date(),
        status: "ACTIVE",
      },
      update: {
        roleId: roles.get(u.roleCode)!,
      },
    });
  }

  // 3. Categories preserving British Furniture taxonomy
  const rootCategories = [
    {
      name: "Seating",
      slug: "seating",
      description: "Ergonomic task chairs, executive leather seating, conference and visitor chairs crafted for all-day workplace comfort.",
      imageUrl: "/images/catalog/seating-cat.jpg",
      sortOrder: 1,
      isFeatured: true,
      legacyMagentoUrl: "/products/seating.html",
      children: [
        { name: "Executive Chairs", slug: "executive-chairs", sortOrder: 1 },
        { name: "Task & Operator Chairs", slug: "task-and-operator-chairs", sortOrder: 2 },
        { name: "Posture Chairs", slug: "posture-chairs", sortOrder: 3 },
        { name: "Conference Chairs", slug: "conference-chairs", sortOrder: 4 },
        { name: "Visitor Chairs", slug: "visitor-chairs", sortOrder: 5 },
        { name: "Reception Chairs", slug: "reception-chairs", sortOrder: 6 },
        { name: "Heavy Duty Chairs", slug: "heavy-duty-chairs", sortOrder: 7 },
        { name: "Seating Accessories", slug: "accessory", sortOrder: 8 },
      ],
    },
    {
      name: "Soft Seating",
      slug: "soft-seating",
      description: "Architectural sofas, acoustic privacy booths, modular unit seating, and statement armchairs for reception and breakout zones.",
      imageUrl: "/images/catalog/soft-seating-cat.jpg",
      sortOrder: 2,
      isFeatured: true,
      legacyMagentoUrl: "/products/soft-seating.html",
      children: [
        { name: "Armchairs", slug: "armchairs", sortOrder: 1 },
        { name: "Swivel Armchairs", slug: "swivel-armchair", sortOrder: 2 },
        { name: "Sofas", slug: "sofas", sortOrder: 3 },
        { name: "Privacy Booths", slug: "privacy-booths", sortOrder: 4 },
        { name: "Unit Seating", slug: "unit-seating", sortOrder: 5 },
        { name: "Wide Chairs", slug: "wide-chairs", sortOrder: 6 },
        { name: "Ottomans", slug: "ottomans", sortOrder: 7 },
      ],
    },
    {
      name: "Furniture",
      slug: "furniture",
      description: "Commercial desks, height-adjustable sit-stand workstations, boardroom tables, steel pedestals, and acoustic screens.",
      imageUrl: "/images/catalog/furniture-cat.jpg",
      sortOrder: 3,
      isFeatured: true,
      legacyMagentoUrl: "/products/furniture.html",
      children: [
        { name: "Desks", slug: "desks", sortOrder: 1 },
        { name: "Height Adjustable Desks", slug: "height-adjustable-desks", sortOrder: 2 },
        { name: "Corner Desks", slug: "corner-desks", sortOrder: 3 },
        { name: "Workstations", slug: "workstations", sortOrder: 4 },
        { name: "Boardroom & Conference Tables", slug: "boardroom-and-conference-tables", sortOrder: 5 },
        { name: "Storage & Pedestals", slug: "pedestals", sortOrder: 6 },
        { name: "Electrical Accessories", slug: "electrical-accessories", sortOrder: 7 },
        { name: "Acoustic Baffles", slug: "acoustic-baffles", sortOrder: 8 },
      ],
    },
    {
      name: "Bundles",
      slug: "bundle",
      description: "Complete coordinated desk, pedestal, and ergonomic seating packages with multi-piece value.",
      imageUrl: "/images/catalog/bundle-cat.jpg",
      sortOrder: 4,
      isFeatured: true,
      legacyMagentoUrl: "/products/bundle.html",
      children: [],
    },
  ];

  const catIdBySlug = new Map<string, string>();
  for (const root of rootCategories) {
    const parent = await db.category.upsert({
      where: { slug: root.slug },
      create: {
        name: root.name,
        slug: root.slug,
        description: root.description,
        imageUrl: root.imageUrl,
        sortOrder: root.sortOrder,
        isFeatured: root.isFeatured,
        isVisibleInNav: true,
        legacyMagentoUrl: root.legacyMagentoUrl,
        seoTitle: `${root.name} | British Furniture`,
        seoDescription: root.description,
      },
      update: {
        name: root.name,
        description: root.description,
        imageUrl: root.imageUrl,
        sortOrder: root.sortOrder,
      },
    });
    catIdBySlug.set(root.slug, parent.id);

    for (const child of root.children) {
      const sub = await db.category.upsert({
        where: { slug: child.slug },
        create: {
          name: child.name,
          slug: child.slug,
          parentId: parent.id,
          sortOrder: child.sortOrder,
          isVisibleInNav: true,
          legacyMagentoUrl: `/products/${root.slug}/${child.slug}.html`,
          seoTitle: `${child.name} — ${root.name} | British Furniture`,
        },
        update: {
          name: child.name,
          parentId: parent.id,
          sortOrder: child.sortOrder,
        },
      });
      catIdBySlug.set(child.slug, sub.id);
    }
  }

  // 4. Products (authentic British Furniture catalogue items with GBP pence pricing)
  const productsSeed = [
    {
      sku: "BF-CHR-NOLA-01",
      slug: "nola-medium-black-soft-bonded-leather-executive-chair",
      name: "Nola Medium Black Soft Bonded Leather Executive Chair",
      categorySlug: "executive-chairs",
      pricePence: 34900,
      compareAtPricePence: 41900,
      stock: 24,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/op000225_1.jpg",
      shortDescription: "Tailored medium-back executive chair upholstered in supple black bonded leather with polished chrome arms and tilt-lock mechanism.",
      description: "Designed for leadership suites and contemporary meeting rooms, the Nola Executive Chair pairs deeply cushioned bonded leather upholstery with a heavy-duty chrome 5-star base and smooth synchro-tilt tension control.",
      dimensions: "W 640mm × D 660mm × H 980–1060mm (Seat Height 460–540mm)",
      materialsAndCare: "Soft bonded leather upholstery, die-cast aluminium armrests, polished steel base. Wipe clean with a damp microfibre cloth; avoid abrasive solvents.",
      attributes: [
        { name: "Upholstery", value: "Soft Bonded Leather" },
        { name: "Colour", value: "Black" },
        { name: "Max User Weight", value: "115 kg" },
        { name: "Warranty", value: "5 Years Commercial" },
      ],
      variants: [
        { sku: "BF-CHR-NOLA-BLK", name: "Black Bonded Leather / Chrome", options: { Finish: "Black Leather", Frame: "Polished Chrome" }, pricePence: 34900, stock: 16 },
        { sku: "BF-CHR-NOLA-TAN", name: "Chestnut Bonded Leather / Chrome", options: { Finish: "Chestnut Leather", Frame: "Polished Chrome" }, pricePence: 36500, stock: 8 },
      ],
    },
    {
      sku: "BF-CHR-JACK-01",
      slug: "jackson-black-leather-high-back-executive-chair",
      name: "Jackson Black Leather High Back Executive Chair",
      categorySlug: "executive-chairs",
      pricePence: 32000,
      compareAtPricePence: null,
      stock: 18,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/op000229_1.jpg",
      shortDescription: "High-back executive armchair with integrated lumbar bolster, padded armrests, and gas-lift height adjustment.",
      description: "The Jackson High Back Executive Chair offers generous shoulder and lumbar support for extended desk hours. Finished in matte black leather-look upholstery with twin-wheel hooded castors.",
      dimensions: "W 660mm × D 690mm × H 1120–1200mm",
      materialsAndCare: "Contract-grade leather facing, reinforced nylon base. Dust weekly and treat annually with mild leather conditioner.",
      attributes: [
        { name: "Back Height", value: "High Back" },
        { name: "Colour", value: "Black" },
        { name: "Usage Rating", value: "8 Hours Daily" },
      ],
      variants: [],
    },
    {
      sku: "BF-CHR-ESME-01",
      slug: "esme-blue-fabric-posture-chair-with-height-adjustable-arms",
      name: "Esme Blue Fabric Posture Chair With Height Adjustable Arms",
      categorySlug: "posture-chairs",
      pricePence: 36700,
      compareAtPricePence: 42000,
      stock: 14,
      isFeatured: false,
      isBestseller: true,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/op000233_1.jpg",
      shortDescription: "Ergonomic posture chair with independent backrest angle, seat slide, and height-adjustable soft-touch arms.",
      description: "Engineered for active ergonomic posture, Esme combines high-density sculpted foam with breathable commercial woven fabric in royal navy blue.",
      dimensions: "W 630mm × D 610mm × H 990–1110mm",
      materialsAndCare: "100% recycled polyester contract fabric (100,000 Martindale rubs). Vacuum gently with upholstery attachment.",
      attributes: [
        { name: "Mechanism", value: "3-Lever Async + Seat Slide" },
        { name: "Colour", value: "Royal Blue" },
        { name: "Armrests", value: "Height Adjustable" },
      ],
      variants: [],
    },
    {
      sku: "BF-CHR-BARC-BLK",
      slug: "barcelona-deluxe-black-leather-operator-chair",
      name: "Barcelona Deluxe Black Leather Operator Chair",
      categorySlug: "task-and-operator-chairs",
      pricePence: 51700,
      compareAtPricePence: null,
      stock: 9,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/op000241_2.jpg",
      shortDescription: "Deluxe operator chair featuring deep ergonomic seat contouring and synchronous lock mechanism.",
      description: "Built for demanding commercial environments, the Barcelona Deluxe Operator Chair delivers refined executive styling with full task-chair ergonomics.",
      dimensions: "W 650mm × D 640mm × H 1020–1140mm",
      materialsAndCare: "Full-grain black leather contact surfaces, brushed steel base.",
      attributes: [
        { name: "Category", value: "Operator & Task" },
        { name: "Warranty", value: "5 Years" },
      ],
      variants: [],
    },
    {
      sku: "BF-CHR-CHIRO-01",
      slug: "chiro-high-back-black",
      name: "Chiro High Back Black Ergonomic Chair",
      categorySlug: "posture-chairs",
      pricePence: 56900,
      compareAtPricePence: 62500,
      stock: 3, // Intentionally low stock to verify low-stock alert in admin
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/op000245_2.jpg",
      shortDescription: "Chiropractor-approved high-back ergonomic chair with inflatable lumbar support and multi-functional headrest.",
      description: "Certified for 24-hour multi-shift use, the Chiro High Back provides tailored spinal alignment via an integrated air-cell lumbar cushion and ratchet backrest adjustment.",
      dimensions: "W 670mm × D 650mm × H 1180–1310mm",
      materialsAndCare: "24/7 contract-rated black fabric, steel-reinforced chassis.",
      attributes: [
        { name: "Usage Rating", value: "24/7 Heavy Duty" },
        { name: "Lumbar", value: "Inflatable Air Cushion" },
      ],
      variants: [],
    },
    {
      sku: "BF-CHR-SPRY-01",
      slug: "spry-stool-black-frame-black-fabric",
      name: "Spry High Stool Black Frame Black Fabric",
      categorySlug: "task-and-operator-chairs",
      pricePence: 90800,
      compareAtPricePence: null,
      stock: 11,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/op000220_1.jpg",
      shortDescription: "Architectural draughtsman and counter-height stool with supportive backrest and circular chrome footring.",
      description: "Ideal for studio workbenches, standing collaboration tables, and reception counters.",
      dimensions: "W 580mm × D 580mm × H 1040–1290mm",
      materialsAndCare: "Powder-coated black frame with contract-grade black wool-blend fabric.",
      attributes: [
        { name: "Type", value: "Draughtsman / High Stool" },
        { name: "Footring", value: "Height Adjustable Chrome" },
      ],
      variants: [],
    },
    {
      sku: "BF-SOF-OTTAWA-CHALK",
      slug: "ottawa-122cm-wide-chalk-faux-leather-ebony-wood-feet-with-socket",
      name: "Ottawa 122cm Wide Soft Seating Sofa — Chalk With Power Socket",
      categorySlug: "sofas",
      pricePence: 99300,
      compareAtPricePence: 112000,
      stock: 7,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/nss04858_2.jpg",
      shortDescription: "Two-seat architectural breakout sofa in Chalk faux leather on turned ebony wood feet with integrated UK power module.",
      description: "The Ottawa 122cm modular sofa transforms reception lounges and collaborative zones. Crafted with a solid hardwood frame, high-resilience CMHR foam cushions, and a flush-mounted UK mains + USB-C charging socket.",
      dimensions: "W 1220mm × D 760mm × H 780mm (Seat Height 440mm)",
      materialsAndCare: "Antimicrobial wipe-clean faux leather, FSC-certified solid beech feet in ebony stain.",
      attributes: [
        { name: "Width", value: "122cm (2-Seater)" },
        { name: "Feet Finish", value: "Ebony Wood" },
        { name: "Power Integration", value: "1 × UK Socket + USB" },
      ],
      variants: [
        { sku: "BF-SOF-OTT-CHALK-PWR", name: "Chalk Faux Leather / Ebony Feet + Socket", options: { Upholstery: "Chalk Faux Leather", Feet: "Ebony Wood", Power: "With UK Socket" }, pricePence: 99300, stock: 4 },
        { sku: "BF-SOF-OTT-CHILLI", name: "Chilli Faux Leather / Ebony Feet", options: { Upholstery: "Chilli Faux Leather", Feet: "Ebony Wood", Power: "Standard" }, pricePence: 68900, stock: 6 },
        { sku: "BF-SOF-OTT-CREAM", name: "Cream Faux Leather / Light Oak Feet", options: { Upholstery: "Cream Faux Leather", Feet: "Light Wood", Power: "Standard" }, pricePence: 68900, stock: 5 },
      ],
    },
    {
      sku: "BF-SOF-CROFTON-01",
      slug: "crofton-62cm-square-flint-faux-leather-ebony-wood-feet",
      name: "Crofton 62cm Square Ottoman — Flint Faux Leather Ebony Wood Feet",
      categorySlug: "ottomans",
      pricePence: 39500,
      compareAtPricePence: null,
      stock: 15,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/nss04871_2.jpg",
      shortDescription: "Clean-lined 62cm square contract ottoman upholstered in Flint faux leather on solid ebony-stained feet.",
      description: "Versatile modular seating cube designed for informal meeting spaces, libraries, and executive waiting areas.",
      dimensions: "W 620mm × D 620mm × H 440mm",
      materialsAndCare: "Crib 5 flame-retardant contract vinyl; wipe clean with mild soap solution.",
      attributes: [
        { name: "Footprint", value: "62cm × 62cm" },
        { name: "Fire Rating", value: "BS 5852 Crib 5" },
      ],
      variants: [],
    },
    {
      sku: "BF-FRN-PED-BLK",
      slug: "steel-slim-mobile-pedestal-black",
      name: "Steel Slim Under-Desk Mobile Pedestal — Matte Black",
      categorySlug: "pedestals",
      pricePence: 34500,
      compareAtPricePence: null,
      stock: 22,
      isFeatured: false,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/i004297_2.jpg",
      shortDescription: "Narrow-footprint 3-drawer lockable steel pedestal with anti-tilt fifth castor and stationery tray.",
      description: "Powder-coated heavy-gauge steel mobile pedestal engineered to fit neatly beneath compact workstations while accommodating A4 and foolscap suspension files.",
      dimensions: "W 300mm × D 520mm × H 595mm",
      materialsAndCare: "Powder-coated cold-rolled steel. Includes 2 master keys.",
      attributes: [
        { name: "Drawers", value: "2 Personal + 1 Filing" },
        { name: "Locking", value: "Central Key Lock" },
      ],
      variants: [],
    },
    {
      sku: "BF-FRN-MOD-BLK",
      slug: "impulse-desktop-module-2-x-uk-sockets-smart-charge-black",
      name: "Impulse Desktop Power Module — 2× UK Sockets & Smart USB Charge",
      categorySlug: "electrical-accessories",
      pricePence: 11200,
      compareAtPricePence: null,
      stock: 40,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/ip000001_1.jpg",
      shortDescription: "Desk-mounted power rail featuring 2 × UK 3.15A fused sockets, neon master switch, and 500mm 3-pole connector lead.",
      description: "Clamps securely to desks 18mm–35mm thick for tidy surface-level power and device charging without crawling under the desk.",
      dimensions: "W 220mm × D 68mm × H 52mm",
      materialsAndCare: "Flame-retardant polycarbonate housing with anodised aluminium trim.",
      attributes: [
        { name: "Certification", value: "BS 5733 & CE" },
        { name: "Lead Length", value: "500mm to 3-Pole" },
      ],
      variants: [
        { sku: "BF-FRN-MOD-BLK-2UK", name: "Matte Black Housing", options: { Colour: "Black" }, pricePence: 11200, stock: 25 },
        { sku: "BF-FRN-MOD-WHT-2UK", name: "Crisp White Housing", options: { Colour: "White" }, pricePence: 11200, stock: 15 },
      ],
    },
    {
      sku: "BF-FRN-DESK-SITSTAND",
      slug: "ascot-electric-sit-stand-desk-oak-black-frame",
      name: "Ascot Dual-Motor Electric Sit-Stand Desk — Natural Oak & Charcoal Frame",
      categorySlug: "height-adjustable-desks",
      pricePence: 64500,
      compareAtPricePence: 74900,
      stock: 12,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/desk-sitstand.jpg",
      shortDescription: "Whisper-quiet dual-motor height adjustable workstation with 4 memory presets and anti-collision sensor.",
      description: "Transition effortlessly between seated focus and standing collaboration. Features a 25mm FSC oak-effect MFC top with twin cable ports and heavy-duty steel columns.",
      dimensions: "W 1600mm × D 800mm × H 650–1250mm",
      materialsAndCare: "25mm heat- and scratch-resistant MFC desktop, powder-coated steel frame.",
      attributes: [
        { name: "Height Range", value: "650mm – 1250mm" },
        { name: "Lift Capacity", value: "120 kg" },
        { name: "Motors", value: "Dual Quiet (<45dB)" },
      ],
      variants: [
        { sku: "BF-FRN-ASCOT-OAK-1600", name: "1600×800mm Natural Oak / Charcoal", options: { Width: "1600mm", Top: "Natural Oak" }, pricePence: 64500, stock: 7 },
        { sku: "BF-FRN-ASCOT-WAL-1600", name: "1600×800mm Walnut / Charcoal", options: { Width: "1600mm", Top: "Walnut" }, pricePence: 66500, stock: 5 },
      ],
    },
    {
      sku: "BF-FRN-RADIAL-OAK",
      slug: "mayfair-radial-cantilever-corner-desk-oak",
      name: "Mayfair Radial Cantilever Corner Desk — White Oak & Silver Frame",
      categorySlug: "corner-desks",
      pricePence: 38500,
      compareAtPricePence: 44500,
      stock: 16,
      isFeatured: true,
      isBestseller: false,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/desk-radial.jpg",
      shortDescription: "Ergonomic 1600×1200mm radial corner workstation with modesty panel and twin cable ports.",
      description: "Engineered for spacious daily workspace layouts with a wipe-clean 25mm white-oak top, double upright silver steel cantilever legs, and floor-levelling glides.",
      dimensions: "W 1600mm × D 1200/800mm × H 725mm",
      materialsAndCare: "FSC white oak MFC top, powder-coated brushed silver steel cantilever frame.",
      attributes: [
        { name: "Top Thickness", value: "25mm MFC" },
        { name: "Cable Management", value: "Twin 80mm Cable Ports" },
      ],
      variants: [],
    },
    {
      sku: "BF-FRN-BRD-WAL8",
      slug: "henley-8-person-oval-boardroom-table-walnut",
      name: "Henley 8-Person Oval Boardroom Table — American Walnut",
      categorySlug: "boardroom-and-conference-tables",
      pricePence: 89500,
      compareAtPricePence: 105000,
      stock: 8,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/table-boardroom.jpg",
      shortDescription: "2400mm oval executive conference table with integrated flush power-tray cutout.",
      description: "Crafted for client presentations and executive meetings with chamfered oval edges, dark architectural steel legs, and concealed central cable management.",
      dimensions: "W 2400mm × D 1200mm × H 735mm",
      materialsAndCare: "American walnut veneer finish with matte black powder-coated steel substructure.",
      attributes: [
        { name: "Capacity", value: "6–8 Persons" },
        { name: "Cable Routing", value: "Central Flip-Top Tray" },
      ],
      variants: [],
    },
    {
      sku: "BF-FRN-CUP-ANT2",
      slug: "chelsea-double-door-steel-storage-cupboard-anthracite",
      name: "Chelsea Two-Door Lockable Office Storage Cupboard — Anthracite",
      categorySlug: "pedestals",
      pricePence: 41000,
      compareAtPricePence: null,
      stock: 14,
      isFeatured: false,
      isBestseller: true,
      isNewArrival: false,
      isBundle: false,
      imageUrl: "/images/catalog/storage-cupboard.jpg",
      shortDescription: "Welded steel twin-door commercial storage cabinet with three adjustable heavy-duty shelves.",
      description: "Secure high-capacity lever-file storage finished in durable anthracite textured powder coat with master-key cylinder lock and reinforced full-height doors.",
      dimensions: "W 1000mm × D 450mm × H 1800mm",
      materialsAndCare: "0.8mm cold-rolled steel shell, wipe clean with damp cloth.",
      attributes: [
        { name: "Shelf Load", value: "45 kg per shelf" },
        { name: "Locking", value: "2-Point Cylinder Lock (2 Keys)" },
      ],
      variants: [],
    },
    {
      sku: "BF-FRN-SCR-CHR1",
      slug: "kensington-acoustic-desk-privacy-screen-charcoal",
      name: "Kensington Desk-Mounted Acoustic Privacy Screen — Charcoal",
      categorySlug: "acoustic-baffles",
      pricePence: 16500,
      compareAtPricePence: 19500,
      stock: 30,
      isFeatured: false,
      isBestseller: false,
      isNewArrival: true,
      isBundle: false,
      imageUrl: "/images/catalog/acoustic-screen.jpg",
      shortDescription: "1600mm pinnable acoustic felt divider screen with brushed aluminium desk clamps.",
      description: "Reduces ambient open-plan office chatter and visual distraction. Supplied with universal top-mount clamps suitable for 18–32mm desktops.",
      dimensions: "W 1600mm × H 400mm × T 28mm",
      materialsAndCare: "Class-C recycled PET acoustic core wrapped in woven charcoal wool-blend felt.",
      attributes: [
        { name: "Acoustic Rating", value: "NRC 0.80" },
        { name: "Mount Type", value: "Brushed Aluminium Desk Clamps" },
      ],
      variants: [],
    },
    {
      sku: "BF-BND-IMP-1600-01",
      slug: "impulse-1600-800-silver-cant-desk-maple-2-dr-mobile-ped-relay-silver-back",
      name: "Impulse 1600/800 Workstation Bundle — Maple Desk, Pedestal & Mesh Task Chair",
      categorySlug: "bundle",
      pricePence: 99000,
      compareAtPricePence: 114000,
      stock: 10,
      isFeatured: true,
      isBestseller: true,
      isNewArrival: false,
      isBundle: true,
      imageUrl: "/images/catalog/bund1402_1.jpg",
      shortDescription: "Complete ready-to-work office bundle: 1600×800mm cantilever desk, lockable 2-drawer mobile pedestal, and Relay ergonomic mesh chair.",
      description: "Curated for rapid commercial fit-outs and executive home offices, this matched bundle combines our Impulse 1600mm cantilever desk with a lockable pedestal and breathable mesh task chair.",
      dimensions: "Desk: W 1600mm × D 800mm × H 730mm | Pedestal: W 420mm × D 500mm × H 595mm",
      materialsAndCare: "25mm wipe-clean MFC desktop, silver steel cantilever leg frame, breathable nylon mesh chair back.",
      attributes: [
        { name: "Included Pieces", value: "Desk + Pedestal + Task Chair" },
        { name: "Desk Size", value: "1600 × 800mm" },
      ],
      variants: [
        { sku: "BF-BND-IMP-MAPLE", name: "Maple Top / Silver Frame", options: { Finish: "Maple" }, pricePence: 99000, stock: 4 },
        { sku: "BF-BND-IMP-GREYOAK", name: "Grey Oak Top / Silver Frame", options: { Finish: "Grey Oak" }, pricePence: 99000, stock: 3 },
        { sku: "BF-BND-IMP-WALNUT", name: "Walnut Top / Silver Frame", options: { Finish: "Walnut" }, pricePence: 99000, stock: 3 },
      ],
    },
  ];

  for (const p of productsSeed) {
    const categoryId = catIdBySlug.get(p.categorySlug) ?? catIdBySlug.get("furniture")!;
    const existing = await db.product.findUnique({ where: { sku: p.sku } });
    if (existing) continue;

    const createdProduct = await db.product.create({
      data: {
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        categoryId,
        shortDescription: p.shortDescription,
        description: p.description,
        materialsAndCare: p.materialsAndCare,
        dimensions: p.dimensions,
        pricePence: p.pricePence,
        compareAtPricePence: p.compareAtPricePence,
        status: ProductStatus.PUBLISHED,
        publishedAt: new Date(),
        isFeatured: p.isFeatured,
        isBestseller: p.isBestseller,
        isNewArrival: p.isNewArrival,
        isBundle: p.isBundle,
        seoTitle: `${p.name} | British Furniture`,
        seoDescription: p.shortDescription,
        images: {
          create: [
            {
              url: p.imageUrl,
              altText: p.name,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
        },
        attributes: {
          create: p.attributes.map((a, idx) => ({
            name: a.name,
            value: a.value,
            sortOrder: idx,
          })),
        },
      },
    });

    if (p.variants.length > 0) {
      for (let i = 0; i < p.variants.length; i++) {
        const v = p.variants[i];
        const variant = await db.productVariant.create({
          data: {
            productId: createdProduct.id,
            sku: v.sku,
            name: v.name,
            options: v.options,
            pricePence: v.pricePence,
            compareAtPricePence: p.compareAtPricePence,
            imageUrl: p.imageUrl,
            sortOrder: i,
          },
        });
        await db.inventory.create({
          data: {
            productId: createdProduct.id,
            variantId: variant.id,
            quantityOnHand: v.stock,
            lowStockThreshold: 5,
            movements: {
              create: {
                delta: v.stock,
                reason: "INITIAL_STOCK",
                note: "Development seed initial stock",
              },
            },
          },
        });
      }
    } else {
      await db.inventory.create({
        data: {
          productId: createdProduct.id,
          variantId: null,
          quantityOnHand: p.stock,
          lowStockThreshold: 5,
          movements: {
            create: {
              delta: p.stock,
              reason: "INITIAL_STOCK",
              note: "Development seed initial stock",
            },
          },
        },
      });
    }
  }

  // 5. Promotional Coupons
  await db.coupon.upsert({
    where: { code: "WELCOME10" },
    create: {
      code: "WELCOME10",
      description: "10% off your first British Furniture order over £150",
      discountType: DiscountType.PERCENTAGE,
      value: 10,
      minOrderPence: 15000,
      maxDiscountPence: 25000,
      isActive: true,
      isNewsletterPromo: true,
    },
    update: {},
  });

  await db.coupon.upsert({
    where: { code: "OFFICE50" },
    create: {
      code: "OFFICE50",
      description: "£50 off commercial orders over £500",
      discountType: DiscountType.FIXED_AMOUNT,
      value: 5000,
      minOrderPence: 50000,
      isActive: true,
    },
    update: {},
  });

  // 6. Banners
  const heroCount = await db.banner.count({ where: { placement: BannerPlacement.HERO } });
  if (heroCount === 0) {
    await db.banner.createMany({
      data: [
        {
          placement: BannerPlacement.HERO,
          badgeText: "Special Offer",
          title: "Furniture For Sale — Up to 50% Off Selected Ranges",
          subtitle:
            "Commercial seating, executive chairs, soft seating, and tailored contract tables ready for rapid UK dispatch.",
          ctaText: "Explore Offers",
          ctaHref: "/products",
          imageUrl: "/images/banners/hero-slide-1-hd.jpg",
          sortOrder: 0,
          isActive: true,
        },
        {
          placement: BannerPlacement.HERO,
          badgeText: "Mega Sale",
          title: "Up to 50% Off Soft Seating & Sofa Collections",
          subtitle:
            "Acoustic reception sofas, modular waiting-room seating, and upholstered suites built for UK workplaces.",
          ctaText: "Shop Now",
          ctaHref: "/categories/soft-seating",
          imageUrl: "/images/banners/hero-slide-2-hd.jpg",
          sortOrder: 1,
          isActive: true,
        },
        {
          placement: BannerPlacement.HERO,
          badgeText: "Featured Seating",
          title: "Furniture You Will Love — Ergonomic & Studio Seating",
          subtitle:
            "Accent chairs, cantilevered visitor frames, and posture-certified task seating.",
          ctaText: "Buy Now",
          ctaHref: "/categories/seating",
          imageUrl: "/images/banners/hero-slide-3-hd.jpg",
          sortOrder: 2,
          isActive: true,
        },
        {
          placement: BannerPlacement.PROMO_SECTION,
          badgeText: "Coordinated Fit-Outs",
          title: "Save on Complete Workstation Bundles",
          subtitle:
            "Matched cantilever desks, lockable steel pedestals, and breathable ergonomic task chairs ready for rapid dispatch.",
          ctaText: "Shop Bundles",
          ctaHref: "/categories/bundle",
          imageUrl: "/images/catalog/bundle-cat.jpg",
          sortOrder: 3,
          isActive: true,
        },
      ],
    });
  }

  // 7. CMS Pages
  const cmsPages = [
    {
      slug: "about",
      title: "About British Furniture",
      template: "ABOUT",
      excerpt: "Supplying enduring commercial, executive, and workspace furniture across the United Kingdom from our Southampton base.",
      body: `## Who We Are\n\nBased in Southampton at 12 Shirley Road (SO15 3EU), British Furniture partners with architects, facilities managers, SMEs, and home-office professionals across the UK.\n\n## Our Approach\n\nEvery chair, desk, and soft-seating module in our collection is selected for structural longevity, ergonomic certification, and honest material finish—backed by dedicated UK trade support on **03303209609**.`,
    },
    {
      slug: "services",
      title: "Workspace Services & Installation",
      template: "SERVICE",
      excerpt: "From bespoke floorplate planning to two-person room-of-choice installation and special trade orders.",
      body: `## Bespoke Workspace Services\n\nWhether you are furnishing a single executive suite or fitting out a 200-seat headquarters, our team supports space planning, fabric swatch selection, and phased delivery.\n\n## Installation & Assembly\n\nUse our interactive installation estimator or submit a bespoke project brief for a confirmed commercial quotation.`,
    },
    {
      slug: "shipping",
      title: "Delivery & Shipping Information",
      template: "POLICY",
      excerpt: "Clear UK mainland delivery options, lead times, and two-person assembly services.",
      body: `## UK Mainland Delivery\n\n- **Standard UK Mainland Delivery:** £19.95 (Free on qualifying orders over £250 GBP).\n- **Next-Day Priority Courier:** £39.95 on in-stock items ordered before 2:00pm.\n- **Two-Person Room-of-Choice & Assembly:** £89.00.\n\n*Note: Final Highlands, Islands, and Northern Ireland surcharges are confirmed prior to dispatch.*`,
    },
    {
      slug: "delivery",
      title: "Delivery & Warranty",
      template: "POLICY",
      excerpt: "UK mainland delivery services, installation lead times, and our 5-year commercial furniture warranty.",
      body: `## UK Mainland Delivery\n\n- **Standard UK Mainland Delivery:** £19.95 (Free on qualifying orders over £250 GBP).\n- **Next-Day Priority Courier:** £39.95 on in-stock items ordered before 2:00pm.\n- **Two-Person Room-of-Choice & Assembly:** £89.00.\n\n*Note: Final Highlands, Islands, and Northern Ireland surcharges are confirmed prior to dispatch.*\n\n## Commercial Warranty\n\nAll contract seating, sit-stand desks, and commercial storage units include up to a **5-year structural warranty** against manufacturing defects under normal 8-hour daily commercial use (unless otherwise specified on the product datasheet).\n\nFor delivery scheduling or warranty support, call our Southampton trade desk on **03303209609** or email **trade@britishfurniture.co.uk**.`,
    },
    {
      slug: "returns",
      title: "Returns & Refunds Policy",
      template: "POLICY",
      excerpt: "Straightforward returns guidance for standard and bespoke commercial furniture orders.",
      body: `## Returns Policy\n\nStandard stocked items may be returned in unused original packaging within our configured **30-day return window**. Made-to-order and bespoke upholstery items are non-returnable unless faulty.\n\nTo request a return or report transit damage, please sign in to your account order history or contact **trade@britishfurniture.co.uk**.`,
    },
    {
      slug: "privacy-policy",
      title: "Privacy & Cookies Policy",
      template: "POLICY",
      excerpt: "How British Furniture protects customer data and manages cookies under UK GDPR and PECR.",
      body: `## Data Protection (UK GDPR)\n\nWe collect only the personal information required to fulfil your order, manage your account, or respond to your enquiry. Payment card details are never stored on British Furniture servers.\n\n## How We Use Cookies\n\n- **bf_session (Strictly Necessary):** First-party HttpOnly session token maintaining customer or staff login state and CSRF protection (up to 14 days).\n- **bf_guest_cart (Strictly Necessary):** First-party HttpOnly identifier keeping your shopping basket intact across visits (30 days).\n- **bf_guest_wishlist (Strictly Necessary):** First-party HttpOnly identifier storing saved guest wishlist items (30 days).\n- **bf_cookie_consent (Strictly Necessary):** First-party preference cookie recording your selected cookie categories, consent policy version, and timestamp (180 days).\n- **bf_functional_prefs (Functional, Optional):** Only stored if you opt into Functional cookies to remember optional UI preferences (90 days).\n- **Analytics & Marketing (Optional):** Google Analytics 4 (NEXT_PUBLIC_GA4_MEASUREMENT_ID) and Meta Pixel (NEXT_PUBLIC_META_PIXEL_ID) remain completely inactive unless configured by the store administrator AND explicitly enabled by your consent.\n\n## Third-Party Payment Processing\n\nWhen live card checkout is enabled (Stripe), Stripe may set strictly necessary fraud-prevention cookies during payment confirmation that cannot be controlled by this banner.\n\n## Withdrawing Consent\n\nYou can review, change, or withdraw optional cookie consent at any time using the **Cookie Settings** link in the footer or on this page.`,
    },
    {
      slug: "terms",
      title: "Terms & Conditions",
      template: "POLICY",
      excerpt: "Commercial and consumer terms of sale for British Furniture.",
      body: `## Terms of Sale\n\nAll prices are stated in Pounds Sterling (GBP). Orders are subject to stock availability and payment verification.`,
    },
    {
      slug: "faqs",
      title: "Frequently Asked Questions",
      template: "STANDARD",
      excerpt: "Answers on delivery lead times, VAT invoices, bulk trade orders, and warranties.",
      body: `## Common Questions\n\n### Do you provide VAT invoices?\nYes, every confirmed order includes a breakdown of UK VAT (20%).\n\n### Can I request bespoke fabrics or bulk pricing?\nYes — contact our Southampton trade desk on 03303209609 or submit a Bespoke Request.`,
    },
  ];

  for (const page of cmsPages) {
    await db.cmsPage.upsert({
      where: { slug: page.slug },
      create: {
        ...page,
        status: CmsStatus.PUBLISHED,
        publishedAt: new Date(),
        seoTitle: `${page.title} | British Furniture`,
        seoDescription: page.excerpt,
      },
      update: {
        title: page.title,
        excerpt: page.excerpt,
        body: page.body,
      },
    });
  }

  // 8. Store Settings
  const settingsSeed: Array<{ key: string; value: unknown; category: string }> = [
    { key: "store_name", value: "British Furniture", category: "general" },
    { key: "support_phone", value: "03303209609", category: "contact" },
    { key: "support_email", value: "trade@britishfurniture.co.uk", category: "contact" },
    { key: "address", value: "12 Shirley Road, Southampton, SO15 3EU, United Kingdom", category: "contact" },
    { key: "free_delivery_threshold_pence", value: 25000, category: "shipping" },
    { key: "return_window_days", value: 30, category: "policies" },
    { key: "vat_rate_bps", value: 2000, category: "tax" },
    { key: "prices_include_vat", value: true, category: "tax" },
    { key: "announcement_enabled", value: true, category: "cms" },
    { key: "announcement_text", value: "Free UK Mainland Delivery on Orders Over £250 · Dedicated Trade Support: 03303209609", category: "cms" },
    { key: "newsletter_popup_enabled", value: true, category: "promotions" },
    { key: "newsletter_popup_title", value: "Get 25% Discount", category: "promotions" },
    { key: "newsletter_popup_description", value: "Subscribe to the British Furniture mailing list to receive updates on new arrivals, special offers and our promotions.", category: "promotions" },
    { key: "newsletter_promo_code", value: "WELCOME10", category: "promotions" },
  ];

  for (const s of settingsSeed) {
    await db.storeSetting.upsert({
      where: { key: s.key },
      create: { key: s.key, value: s.value as never, category: s.category },
      update: {},
    });
  }

  console.info("Development seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
