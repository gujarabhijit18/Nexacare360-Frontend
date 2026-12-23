import i18n from '@/i18n';
import type { TFunction } from 'i18next';

export const pharmacyEn = {
  pharmacyMedicines: {
    pageTitle: "Medicine Management",
    pageSubtitle: "Manage medicine catalog, stock and expiry status",
    addMedicine: "Add Medicine",
    bulkAdd: "Bulk Add",
    downloadTemplate: "Download Template",
    downloadTemplateTitle: "Get the bulk upload template",
    uploadTitle: "Upload filled template file",
    uploadMedicines: "Upload Medicines",
    exportTitle: "Export medicines list",
    exportMedicines: "Export Medicines",
    exportExcel: "Export as Excel (.xlsx)",
    exportPdf: "Export PDF (.pdf)",
    editTitle: "Edit Medicine",
    deleteTitle: "Delete Medicine",
    viewTitle: "View Details",
    deleteConfirmTitle: "Delete Medicine",
    deleteConfirmText: "Are you sure you want to delete",
    stats: {
      total: "Total Medicines",
      totalHint: "Current catalog count",
      inStock: "In Stock",
      inStockHint: "Available for dispensing",
      lowStock: "Low Stock Alerts",
      lowStockHint: "Needs reorder attention",
      expired: "Expired / Expiring Soon",
      expiredHint: "Check batch expiry dates"
    },
    filters: {
      searchPlaceholder: "Search medicine, batch, supplier...",
      categoryLabel: "Category",
      filterAlerts: "Filter Alerts:",
      allMedicines: "All Medicines",
      lowStock: "Low Stock",
      expiryAlerts: "Expiry Alerts",
      expiringSoon: "Expiring Soon"
    },
    table: {
      name: "Medicine",
      batch: "Batch",
      expiryDate: "Expiry",
      price: "Price",
      stockQuantity: "Qty",
      status: "Alerts / Status",
      supplier: "Supplier",
      actions: "Actions",
      emptyText: "No medicines found in catalog."
    },
    modal: {
      addTitle: "Add New Medicine",
      editTitle: "Edit Medicine",
      viewTitle: "Medicine Details",
      medicineName: "Medicine Name",
      genericName: "Generic Name",
      barcode: "Barcode",
      batchNumber: "Batch Number",
      category: "Category",
      unit: "Unit",
      unitPrice: "Unit Price (Rs.)",
      stockQuantity: "Stock Quantity",
      reorderLevel: "Reorder Level",
      expiryDate: "Expiry Date",
      manufacturer: "Manufacturer",
      supplier: "Supplier",
      description: "Description",
      skuCode: "SKU Code",
      cancel: "Cancel",
      save: "Save Medicine",
      saving: "Saving...",
      delete: "Delete",
      deleting: "Deleting..."
    }
  },
  pharmacyPrescriptions: {
    pageTitle: "Prescription Management",
    pageSubtitle: "Validate and complete prescriptions with medicine mapping",
    stats: {
      total: "Total Prescriptions",
      totalHint: "Queue and history total",
      approved: "Approved",
      approvedHint: "Ready for dispensing",
      pending: "Pending",
      pendingHint: "Awaiting verification",
      completed: "Completed",
      completedHint: "Dispensed to patient"
    },
    filters: {
      searchPlaceholder: "Search prescription, patient, doctor...",
      statusLabel: "Status"
    },
    table: {
      prescriptionId: "Prescription",
      patient: "Patient",
      doctor: "Doctor",
      date: "Date",
      medicinesCount: "Medicines",
      status: "Status",
      actions: "Actions",
      emptyText: "No prescriptions found in queue.",
      viewDetails: "View Details"
    },
    medValidation: {
      expired: "EXPIRED",
      outOfStock: "Out of Stock",
      lowStock: "Low Stock",
      available: "Available",
      notFound: "Not Found in Catalog"
    }
  },
  pharmacyPurchases: {
    pageTitle: "Purchase Management",
    pageSubtitle: "Create and monitor medicine purchase orders",
    listView: "List View",
    gridView: "Grid View",
    newOrder: "New Purchase Order",
    stats: {
      totalOrders: "Total Orders",
      totalOrdersHint: "All orders created",
      inTransit: "In Transit",
      inTransitHint: "Awaiting delivery",
      delivered: "Delivered",
      deliveredHint: "Received stock",
      pending: "Pending",
      pendingHint: "Awaiting approval",
      pendingOrders: "Pending Orders",
      pendingOrdersHint: "Awaiting delivery",
      completedOrders: "Completed Orders",
      completedOrdersHint: "Stock received",
      totalSpend: "Total Spend",
      totalSpendHint: "Cumulative order cost"
    },
    filters: {
      searchPlaceholder: "Search purchase order, supplier...",
      statusLabel: "Status"
    },
    table: {
      orderId: "Order ID",
      supplier: "Supplier",
      orderDate: "Order Date",
      itemsCount: "Items",
      totalAmount: "Total Amount",
      deliveryStatus: "Delivery Status",
      actions: "Actions",
      emptyText: "No purchase orders found."
    },
    createOrder: {
      title: "Create Purchase Order",
      supplier: "Supplier",
      selectSupplier: "Select Supplier",
      medicine: "Medicine",
      selectMedicine: "Select Medicine",
      quantity: "Quantity",
      price: "Price (Rs.)",
      addItem: "Add Item",
      notes: "Notes",
      cancel: "Cancel",
      create: "Create Order"
    }
  },
  pharmacyDashboard: {
    title: "Pharmacy Dashboard",
    subtitle: "Centralized pharmacy operations and insights",
    filterLabel: "Filter:",
    periods: {
      today: "Today",
      last7Days: "Last 7 Days",
      last30Days: "Last 30 Days",
      monthToDate: "Month to Date",
      thisMonth: "This Month",
      last3Months: "Last 3 Months",
      overall: "Overall",
      customRange: "Custom Range"
    },
    stats: {
      totalMedicines: "Total Medicines",
      totalMedicinesHint: "Current catalog count",
      expiryAlerts: "Expiry Alerts",
      expiryAlertsHint: "Near expiry and expired",
      todaySales: "Today Sales",
      todaySalesHint: "Today's generated bill amount",
      monthlySales: "Monthly Sales",
      monthlySalesHint: "Selected filter revenue",
      pendingPurchases: "Pending Purchases",
      pendingPurchasesHint: "Awaiting completion",
      totalSuppliers: "Total Suppliers",
      totalSuppliersHint: "Active vendor network",
      todayRevenue: "Today Revenue",
      sevenDaysRevenue: "7-Day Revenue",
      monthlyRevenue: "Monthly Revenue",
      customRevenue: "Custom Range Revenue",
      totalRevenue: "Total Revenue",
      selectedFilterRevenue: "Selected filter revenue",
      pendingPrescriptions: "Pending Prescriptions",
      pendingPrescriptionsHint: "Today and backlog queue",
      lowStockAlerts: "Low Stock Alerts",
      lowStockAlertsHint: "Needs reorder attention"
    },
    alerts: {
      expiredTitle: "EXPIRED MEDICINES (CRITICAL)",
      lowStockTitle: "LOW STOCK / OUT OF STOCK",
      needsAction: "Needs Action",
      reorderRequired: "Reorder Required"
    }
  },
  pharmacyInventory: {
    title: "Inventory Management",
    subtitle: "Track stock movement, threshold alerts and expiry pipeline",
    refreshTitle: "Refresh Inventory Data",
    tabs: {
      dashboard: "Dashboard",
      inventoryMovements: "Inventory & Stock Movements",
      salesReport: "Sales Report",
      stock: "Stock Inventory",
      suppliers: "Suppliers",
      vendors: "Vendors",
      transactions: "Stock Transactions",
      alerts: "Stock Alerts",
      warehouses: "Warehouses"
    },
    stats: {
      totalItems: "Total Items",
      totalItemsHint: "Tracked in inventory",
      lowStock: "Low Stock",
      lowStockCount: "Low Stock Items",
      lowStockCountHint: "Reorder required",
      outOfStock: "Out of Stock",
      expiringSoon: "Expiring Soon",
      stockAlerts: "Stock Alerts",
      activeWarehouseUnits: "Active Warehouse Units",
      totalSuppliers: "Total Suppliers",
      totalSuppliersHint: "Active suppliers",
      totalVendors: "Total Vendors",
      totalStockQuantity: "Total Stock Quantity",
      totalInventoryValue: "Total Inventory Value",
      inventoryValue: "Inventory Value",
      inventoryValueHint: "Estimated total cost"
    },
    dashboard: {
      lowStockTitle: "Low Stock Threshold Alerts",
      lowStockSubtitle: "Medicines requiring stock replenishment",
      viewAll: "View All",
      noLowStock: "No low stock alerts recorded.",
      inStock: "in stock",
      limit: "Limit",
      restock: "Restock",
      expiryTitle: "Upcoming Expiry Pipeline",
      expirySubtitle: "Near expiry and expired batch monitoring",
      noExpiring: "No expiring medicines recorded.",
      expires: "Expires",
      expired: "Expired",
      daysLeft: "Days Left",
      dispose: "Dispose"
    },
    hub: {
      title: "Inventory Catalog & Stock Movement Hub",
      products: "Products",
      subtitle: "Clear separation of real-time on-hand stock, inward/outward audit movement ledgers, and threshold reorder alerts.",
      logMovement: "Log Stock Movement",
      addProduct: "Add New Product",
      catalogProducts: "Catalog Products",
      catalogProductsHint: "Registered medicine SKUs",
      stockOnHand: "Stock on Hand",
      stockOnHandHint: "Total physical units",
      inwardRestocks: "Inward Restocks (+)",
      inwardRestocksHint: "Units received from vendors",
      outwardIssued: "Outward Issued (-)",
      outwardIssuedHint: "Units dispensed / issued",
      reorderAlerts: "Reorder Alerts",
      reorderAlertsHint: "At or below safety limit",
      currentCatalog: "Current Stock Catalog",
      movementLedger: "Stock Movement Ledger",
      lowStockAlertsTab: "Low Stock & Reorder Alerts",
      downloadTemplate: "Download Template",
      uploadStock: "Upload Stock",
      exportStock: "Export Stock",
      exportExcel: "Export as Excel (.xlsx)",
      exportPdf: "Export / Print PDF (.pdf)",
      showingItems: "Showing"
    },
    salesReport: {
      title: "Sales Report Analytics",
      subtitle: "Live report data fetched directly from pharmacy sales endpoint",
      updating: "Updating Report...",
      liveBadge: "Live Sales Analytics",
      period: "Period",
      daily: "Daily",
      weekly: "Weekly",
      monthly: "Monthly",
      yearly: "Yearly",
      allTime: "All Time",
      totalSales: "Total Sales",
      noRevenue: "No revenue recorded",
      grossVolume: "Gross sales volume",
      invoiceCount: "Invoice Count",
      invoices: "Invoices",
      totalTransactions: "Total billing transactions",
      avgTicketSize: "Avg Ticket Size",
      avgPerInvoice: "Average per invoice",
      topMedicines: "Top Medicines",
      ranked: "Ranked",
      leadingItems: "Leading sales items",
      topTableTitle: "Top Medicines by Revenue & Volume",
      medicineName: "Medicine Name",
      quantitySold: "Quantity Sold",
      totalRevenue: "Total Revenue",
      avgPriceUnit: "Avg Price / Unit",
      units: "units",
      retry: "Retry"
    },
    warehouses: {
      totalWarehouses: "Total Warehouses",
      activeCount: "Active Count",
      inactiveCount: "Inactive Count",
      heading: "Storage Warehouses & Sub-Depots",
      addWarehouse: "Add Warehouse",
      emptyText: "No warehouse storage units registered yet.",
      name: "Warehouse Name",
      location: "Physical Location",
      capacity: "Slot Capacity",
      slots: "slots",
      status: "Status",
      actions: "Actions",
      active: "Active",
      inactive: "Inactive"
    },
    vendors: {
      title: "Authorized Vendors Directory",
      subtitle: "Manage commercial vendor accounts, service providers, GST records and contract profiles",
      listView: "List View",
      gridView: "Grid View",
      addVendor: "Add Vendor",
      totalVendors: "Total Vendors",
      totalVendorsHint: "Registered vendor accounts",
      activeVendors: "Active Vendors",
      activeVendorsHint: "Current commercial partners",
      inactiveVendors: "Inactive Vendors",
      inactiveVendorsHint: "Suspended or closed accounts",
      inventoryGoodsVendors: "Inventory Goods Vendors",
      inventoryGoodsVendorsHint: "Direct inventory procurement",
      searchPlaceholder: "Search vendor by name, email, phone or GST..."
    },
    suppliers: {
      title: "Suppliers Directory",
      subtitle: "Manage medicine suppliers, contacts and supply history",
      addSupplier: "Add Supplier",
      totalSuppliers: "Total Suppliers",
      activeSuppliers: "Active Suppliers",
      inactiveSuppliers: "Inactive Suppliers",
      searchPlaceholder: "Search supplier by name, contact, phone or email..."
    }
  },
  pharmacyBilling: {
    title: "Billing & Payments",
    subtitle: "Generate medicine invoices with tax and discount calculations",
    fetchDispenseApi: "Fetch Dispense API",
    dispenseQueue: "Dispense Queue",
    downloadInvoice: "Download Pharmacy Invoice",
    createInvoice: "Create Invoice",
    createInvoiceSubtitle: "Select prescription or patient, add medicines, and generate bill.",
    prescriptionOptional: "Prescription (Optional)",
    selectPrescriptionOptional: "Select Prescription (Optional)",
    patientName: "Patient Name",
    selectPatient: "Select Patient",
    paymentMethod: "Payment Method",
    paymentStatus: "Payment Status",
    cash: "Cash",
    card: "Card",
    upi: "UPI",
    medicineItems: "Medicine Items",
    item: "item",
    items: "items",
    addMedicine: "Add Medicine",
    noMedicineItems: 'No medicine items added yet. Click "+ Add Medicine" above to add items.',
    taxPercent: "Tax % (Max 100%)",
    discountPercent: "Discount % (Max 100%)",
    finalAmount: "Final Amount",
    generateInvoice: "Generate Invoice",
    table: {
      invoice: "Invoice",
      patient: "Patient",
      medicines: "Medicines",
      amount: "Amount",
      discount: "Discount",
      method: "Method",
      status: "Status",
      date: "Date",
      actions: "Actions",
      walkInPatient: "Walk-in Patient"
    },
    stats: {
      totalInvoices: "Total Invoices",
      totalInvoicesHint: "Generated billing records",
      totalRevenue: "Total Revenue",
      totalRevenueHint: "Total collected & pending",
      paidInvoices: "Paid Invoices",
      paidInvoicesHint: "Settled bills",
      pendingPayment: "Pending Payment",
      pendingPaymentHint: "Awaiting settlement",
      awaitingDispense: "Awaiting Dispense"
    },
    viewModal: {
      title: "Invoice Details",
      subtitle: "Itemized billing breakdown & patient records",
      fetching: "Fetching invoice details...",
      invoiceDate: "Invoice Date",
      prescriptionId: "Prescription ID",
      invoiceNumber: "Invoice Number",
      itemizedBreakdown: "Itemized Medicines Breakdown",
      medicine: "Medicine",
      unitPrice: "Unit Price",
      qty: "Qty",
      totalPrice: "Total Price",
      subtotal: "Subtotal:",
      discount: "Discount",
      gstTax: "GST / Tax",
      totalAmountPaid: "Total Amount Paid:",
      close: "Close"
    }
  },
  pharmacyReports: {
    title: "Reports & Analytics",
    subtitle: "Sales, inventory, expiry and profit/loss intelligence",
    downloadReport: "Download Report",
    downloading: "Downloading...",
    period: "Period",
    format: "Format",
    tabs: {
      sales: "Sales Analytics",
      inventory: "Inventory Flow",
      expiry: "Expiry Intelligence",
      profitLoss: "Profit & Loss",
      consumption: "Consumption & Trends",
      fastMoving: "Fast Moving"
    },
    periods: {
      all: "All Period",
      daily: "Daily",
      weekly: "Weekly",
      monthly: "Monthly",
      yearly: "Yearly"
    }
  },
  pharmacyCategories: {
    all: "All",
    general: "General",
    tablet: "Tablet",
    capsule: "Capsule",
    syrup: "Syrup",
    injection: "Injection",
    ointment: "Ointment",
    drops: "Drops",
    inhaler: "Inhaler",
    lotion: "Lotion",
    powder: "Powder",
    cream: "Cream",
    gel: "Gel",
    antibiotic: "Antibiotic",
    cardiac: "Cardiac",
    diabetic: "Diabetic",
    analgesic: "Analgesic",
    antiviral: "Antiviral",
    antifungal: "Antifungal",
    vitamins: "Vitamins & Supplements"
  },
  pharmacyStatus: {
    inStock: "In Stock",
    lowStock: "Low Stock",
    expired: "Expired",
    expiringSoon: "Expiring Soon",
    outOfStock: "Out of Stock",
    active: "Active",
    inactive: "Inactive",
    approved: "Approved",
    rejected: "Rejected",
    pending: "Pending",
    completed: "Completed",
    cancelled: "Cancelled",
    delivered: "Delivered",
    inTransit: "In Transit",
    ordered: "Ordered"
  }
};

export const pharmacyHi = {
  pharmacyMedicines: {
    pageTitle: "दवा प्रबंधन",
    pageSubtitle: "दवा सूची, स्टॉक और समाप्ति स्थिति प्रबंधित करें",
    addMedicine: "दवा जोड़ें",
    bulkAdd: "थोक जोड़ें",
    downloadTemplate: "टेम्पलेट डाउनलोड करें",
    downloadTemplateTitle: "थोक अपलोड टेम्पलेट प्राप्त करें",
    uploadTitle: "भरी हुई टेम्पलेट फ़ाइल अपलोड करें",
    uploadMedicines: "दवाएं अपलोड करें",
    exportTitle: "दवाओं की सूची निर्यात करें",
    exportMedicines: "दवाएं निर्यात करें",
    exportExcel: "एक्सेल (.xlsx) के रूप में निर्यात करें",
    exportPdf: "पीडीएफ (.pdf) निर्यात करें",
    editTitle: "दवा संपादित करें",
    deleteTitle: "दवा हटाएं",
    viewTitle: "विवरण देखें",
    deleteConfirmTitle: "दवा हटाएं",
    deleteConfirmText: "क्या आप वाकई हटाना चाहते हैं",
    stats: {
      total: "कुल दवाएं",
      totalHint: "वर्तमान कैटलॉग संख्या",
      inStock: "स्टॉक में",
      inStockHint: "वितरण के लिए उपलब्ध",
      lowStock: "कम स्टॉक सूचना",
      lowStockHint: "पुनः ऑर्डर करने पर ध्यान दें",
      expired: "समाप्त / जल्द समाप्त",
      expiredHint: "बैच समाप्ति तिथियां जांचें"
    },
    filters: {
      searchPlaceholder: "दवा, बैच, आपूर्तिकर्ता खोजें...",
      categoryLabel: "श्रेणी",
      filterAlerts: "अलर्ट फ़िल्टर:",
      allMedicines: "सभी दवाएं",
      lowStock: "कम स्टॉक",
      expiryAlerts: "समाप्ति अलर्ट",
      expiringSoon: "जल्द समाप्त"
    },
    table: {
      name: "दवा",
      batch: "बैच",
      expiryDate: "समाप्ति",
      price: "मूल्य",
      stockQuantity: "मात्रा",
      status: "अलर्ट / स्थिति",
      supplier: "आपूर्तिकर्ता",
      actions: "कार्रवाइयां",
      emptyText: "कैटलॉग में कोई दवा नहीं मिली।"
    },
    modal: {
      addTitle: "नई दवा जोड़ें",
      editTitle: "दवा संपादित करें",
      viewTitle: "दवा विवरण",
      medicineName: "दवा का नाम",
      genericName: "जेनेरिक नाम",
      barcode: "बारकोड",
      batchNumber: "बैच संख्या",
      category: "श्रेणी",
      unit: "इकाई (Unit)",
      unitPrice: "इकाई मूल्य (रु.)",
      stockQuantity: "स्टॉक मात्रा",
      reorderLevel: "पुनः ऑर्डर स्तर",
      expiryDate: "समाप्ति तिथि",
      manufacturer: "निर्माता",
      supplier: "आपूर्तिकर्ता",
      description: "विवरण",
      skuCode: "SKU कोड",
      cancel: "रद्द करें",
      save: "दवा सहेजें",
      saving: "सहेज रहे हैं...",
      delete: "हटाएं",
      deleting: "हटा रहे हैं..."
    }
  },
  pharmacyPrescriptions: {
    pageTitle: "प्रिस्क्रिप्शन प्रबंधन",
    pageSubtitle: "दवा मैपिंग के साथ नुस्खे सत्यापित और पूर्ण करें",
    stats: {
      total: "कुल प्रिस्क्रिप्शन",
      totalHint: "कतार और इतिहास कुल",
      approved: "स्वीकृत",
      approvedHint: "वितरण के लिए तैयार",
      pending: "लंबित",
      pendingHint: "सत्यापन की प्रतीक्षा है",
      completed: "पूर्ण",
      completedHint: "मरीज को वितरित किया गया"
    },
    filters: {
      searchPlaceholder: "प्रिस्क्रिप्शन, मरीज, डॉक्टर खोजें...",
      statusLabel: "स्थिति"
    },
    table: {
      prescriptionId: "प्रिस्क्रिप्शन",
      patient: "मरीज",
      doctor: "डॉक्टर",
      date: "दिनांक",
      medicinesCount: "दवाएं",
      status: "स्थिति",
      actions: "कार्रवाइयां",
      emptyText: "कतार में कोई प्रिस्क्रिप्शन नहीं मिला।",
      viewDetails: "विवरण देखें"
    },
    medValidation: {
      expired: "समाप्त",
      outOfStock: "स्टॉक समाप्त",
      lowStock: "कम स्टॉक",
      available: "उपलब्ध",
      notFound: "कैटलॉग में नहीं मिला"
    }
  },
  pharmacyPurchases: {
    pageTitle: "खरीद प्रबंधन",
    pageSubtitle: "दवा खरीद आदेश बनाएं और निगरानी करें",
    listView: "सूची दृश्य",
    gridView: "ग्रिड दृश्य",
    newOrder: "नया खरीद आदेश",
    stats: {
      totalOrders: "कुल ऑर्डर",
      totalOrdersHint: "बनाए गए सभी ऑर्डर",
      inTransit: "रास्ते में",
      inTransitHint: "डिलीवरी की प्रतीक्षा है",
      delivered: "वितरित",
      deliveredHint: "प्राप्त स्टॉक",
      pending: "लंबित",
      pendingHint: "स्वीकृति की प्रतीक्षा है",
      pendingOrders: "लंबित ऑर्डर",
      pendingOrdersHint: "डिलीवरी की प्रतीक्षा है",
      completedOrders: "पूर्ण ऑर्डर",
      completedOrdersHint: "प्राप्त स्टॉक",
      totalSpend: "कुल खर्च",
      totalSpendHint: "संचयी ऑर्डर लागत"
    },
    filters: {
      searchPlaceholder: "खरीद आदेश, आपूर्तिकर्ता खोजें...",
      statusLabel: "स्थिति"
    },
    table: {
      orderId: "ऑर्डर आईडी",
      supplier: "आपूर्तिकर्ता",
      orderDate: "ऑर्डर दिनांक",
      itemsCount: "आइटम",
      totalAmount: "कुल राशि",
      deliveryStatus: "डिलीवरी स्थिति",
      actions: "कार्रवाइयां",
      emptyText: "कोई खरीद आदेश नहीं मिला।"
    },
    createOrder: {
      title: "खरीद आदेश बनाएं",
      supplier: "आपूर्तिकर्ता",
      selectSupplier: "आपूर्तिकर्ता चुनें",
      medicine: "दवा",
      selectMedicine: "दवा चुनें",
      quantity: "मात्रा",
      price: "मूल्य (रु.)",
      addItem: "आइटम जोड़ें",
      notes: "टिप्पणियाँ",
      cancel: "रद्द करें",
      create: "ऑर्डर बनाएं"
    }
  },
  pharmacyDashboard: {
    title: "फार्मेसी डैशबोर्ड",
    subtitle: "केंद्रीकृत फार्मेसी संचालन और विवरण",
    filterLabel: "फ़िल्टर:",
    periods: {
      today: "आज",
      last7Days: "पिछले 7 दिन",
      last30Days: "पिछले 30 दिन",
      monthToDate: "माह-दर-तारीख",
      thisMonth: "इस महीने",
      last3Months: "पिछले 3 महीने",
      overall: "कुल मिलाकर",
      customRange: "कस्टम रेंज"
    },
    stats: {
      totalMedicines: "कुल दवाएं",
      totalMedicinesHint: "वर्तमान कैटलॉग गणना",
      expiryAlerts: "समाप्ति अलर्ट",
      expiryAlertsHint: "समाप्त और निकट समाप्ति",
      todaySales: "आज की बिक्री",
      todaySalesHint: "आज का बिल संग्रह",
      monthlySales: "मासिक बिक्री",
      monthlySalesHint: "चयनित फ़िल्टर राजस्व",
      pendingPurchases: "लंबित खरीद",
      pendingPurchasesHint: "पूर्णता की प्रतीक्षा",
      totalSuppliers: "कुल आपूर्तिकर्ता",
      totalSuppliersHint: "सक्रिय विक्रेता नेटवर्क",
      todayRevenue: "आज का राजस्व",
      sevenDaysRevenue: "7-दिन का राजस्व",
      monthlyRevenue: "मासिक राजस्व",
      customRevenue: "कस्टम रेंज राजस्व",
      totalRevenue: "कुल राजस्व",
      selectedFilterRevenue: "चयनित फ़िल्टर राजस्व",
      pendingPrescriptions: "लंबित प्रिस्क्रिप्शन",
      pendingPrescriptionsHint: "आज और बैकलॉग कतार",
      lowStockAlerts: "कम स्टॉक अलर्ट",
      lowStockAlertsHint: "पुनः ऑर्डर पर ध्यान आवश्यक"
    },
    alerts: {
      expiredTitle: "समाप्त दवाएं (गंभीर)",
      lowStockTitle: "कम स्टॉक / आउट ऑफ स्टॉक",
      needsAction: "कार्रवाई आवश्यक",
      reorderRequired: "पुनः ऑर्डर आवश्यक"
    }
  },
  pharmacyInventory: {
    title: "इन्वेंटरी प्रबंधन",
    subtitle: "स्टॉक मूवमेंट, थ्रेशोल्ड अलर्ट और एक्सपायरी पाइपलाइन ट्रैक करें",
    refreshTitle: "इन्वेंटरी डेटा रिफ्रेश करें",
    tabs: {
      dashboard: "डैशबोर्ड",
      inventoryMovements: "इन्वेंटरी और स्टॉक मूवमेंट्स",
      salesReport: "बिक्री रिपोर्ट",
      stock: "स्टॉक इन्वेंटरी",
      suppliers: "आपूर्तिकर्ता",
      vendors: "विक्रेता",
      transactions: "स्टॉक लेनदेन",
      alerts: "स्टॉक अलर्ट",
      warehouses: "गोदाम"
    },
    stats: {
      totalItems: "कुल आइटम",
      totalItemsHint: "इन्वेंटरी में ट्रैक किए गए",
      lowStock: "कम स्टॉक",
      lowStockCount: "कम स्टॉक आइटम",
      lowStockCountHint: "पुनः ऑर्डर आवश्यक",
      outOfStock: "स्टॉक समाप्त",
      expiringSoon: "जल्द समाप्त होने वाली",
      stockAlerts: "स्टॉक अलर्ट",
      activeWarehouseUnits: "सक्रिय गोदाम इकाइयाँ",
      totalSuppliers: "कुल आपूर्तिकर्ता",
      totalSuppliersHint: "सक्रिय आपूर्तिकर्ता",
      totalVendors: "कुल विक्रेता",
      totalStockQuantity: "कुल स्टॉक मात्रा",
      totalInventoryValue: "कुल इन्वेंटरी मूल्य",
      inventoryValue: "इन्वेंटरी मूल्य",
      inventoryValueHint: "अनुमानित कुल लागत"
    },
    dashboard: {
      lowStockTitle: "कम स्टॉक थ्रेशोल्ड अलर्ट",
      lowStockSubtitle: "दवाएं जिन्हें पुनः स्टॉक करने की आवश्यकता है",
      viewAll: "सभी देखें",
      noLowStock: "कोई कम स्टॉक अलर्ट दर्ज नहीं है।",
      inStock: "स्टॉक में",
      limit: "सीमा",
      restock: "रीस्टॉक",
      expiryTitle: "आगामी एक्सपायरी पाइपलाइन",
      expirySubtitle: "जल्द समाप्त और समाप्त बैच की निगरानी",
      noExpiring: "कोई समाप्त होने वाली दवा दर्ज नहीं है।",
      expires: "समाप्ति",
      expired: "समाप्त",
      daysLeft: "दिन शेष",
      dispose: "निस्तारण"
    },
    hub: {
      title: "इन्वेंटरी कैटलॉग और स्टॉक मूवमेंट हब",
      products: "उत्पाद",
      subtitle: "रियल-टाइम ऑन-हैंड स्टॉक, इनवर्ड/आउटवर्ड ऑडिट मूवमेंट लेजर और थ्रेशोल्ड रीऑर्डर अलर्ट का स्पष्ट प्रबंधन।",
      logMovement: "स्टॉक मूवमेंट दर्ज करें",
      addProduct: "नया उत्पाद जोड़ें",
      catalogProducts: "कैटलॉग उत्पाद",
      catalogProductsHint: "पंजीकृत दवा SKU",
      stockOnHand: "उपलब्ध स्टॉक",
      stockOnHandHint: "कुल भौतिक इकाइयाँ",
      inwardRestocks: "इनवर्ड रीस्टॉक (+)",
      inwardRestocksHint: "विक्रेताओं से प्राप्त इकाइयाँ",
      outwardIssued: "आउटवर्ड जारी (-)",
      outwardIssuedHint: "वितरित / जारी इकाइयाँ",
      reorderAlerts: "रीऑर्डर अलर्ट",
      reorderAlertsHint: "सुरक्षा सीमा पर या उससे कम",
      currentCatalog: "वर्तमान स्टॉक कैटलॉग",
      movementLedger: "स्टॉक मूवमेंट लेजर",
      lowStockAlertsTab: "कम स्टॉक और रीऑर्डर अलर्ट",
      downloadTemplate: "टेम्पलेट डाउनलोड करें",
      uploadStock: "स्टॉक अपलोड करें",
      exportStock: "स्टॉक निर्यात करें",
      exportExcel: "Excel (.xlsx) के रूप में निर्यात करें",
      exportPdf: "PDF (.pdf) निर्यात / प्रिंट करें",
      showingItems: "दिखा रहे हैं"
    },
    salesReport: {
      title: "बिक्री रिपोर्ट विश्लेषण",
      subtitle: "फार्मेसी बिक्री एंडपॉइंट से सीधे प्राप्त लाइव रिपोर्ट डेटा",
      updating: "रिपोर्ट अपडेट हो रही है...",
      liveBadge: "लाइव बिक्री विश्लेषण",
      period: "अवधि",
      daily: "दैनिक",
      weekly: "साप्ताहिक",
      monthly: "मासिक",
      yearly: "वार्षिक",
      allTime: "सभी समय",
      totalSales: "कुल बिक्री",
      noRevenue: "कोई राजस्व दर्ज नहीं",
      grossVolume: "कुल बिक्री मात्रा",
      invoiceCount: "चालान संख्या",
      invoices: "चालान",
      totalTransactions: "कुल बिलिंग लेनदेन",
      avgTicketSize: "औसत टिकट आकार",
      avgPerInvoice: "प्रति चालान औसत",
      topMedicines: "शीर्ष दवाएं",
      ranked: "रैंक की गई",
      leadingItems: "अग्रणी बिक्री आइटम",
      topTableTitle: "राजस्व और मात्रा के अनुसार शीर्ष दवाएं",
      medicineName: "दवा का नाम",
      quantitySold: "बेची गई मात्रा",
      totalRevenue: "कुल राजस्व",
      avgPriceUnit: "औसत मूल्य / इकाई",
      units: "इकाइयाँ",
      retry: "पुनः प्रयास करें"
    },
    warehouses: {
      totalWarehouses: "कुल गोदाम",
      activeCount: "सक्रिय संख्या",
      inactiveCount: "निष्क्रिय संख्या",
      heading: "भंडारण गोदाम और उप-डिपो",
      addWarehouse: "गोदाम जोड़ें",
      emptyText: "अभी तक कोई गोदाम इकाई पंजीकृत नहीं है।",
      name: "गोदाम का नाम",
      location: "भौतिक स्थान",
      capacity: "स्लॉट क्षमता",
      slots: "स्लॉट",
      status: "स्थिति",
      actions: "कार्रवाई",
      active: "सक्रिय",
      inactive: "निष्क्रिय"
    },
    vendors: {
      title: "अधिकृत विक्रेता निर्देशिका",
      subtitle: "वाणिज्यिक विक्रेता खाते, सेवा प्रदाता, GST रिकॉर्ड और अनुबंध प्रोफ़ाइल प्रबंधित करें",
      listView: "सूची दृश्य",
      gridView: "ग्रिड दृश्य",
      addVendor: "विक्रेता जोड़ें",
      totalVendors: "कुल विक्रेता",
      totalVendorsHint: "पंजीकृत विक्रेता खाते",
      activeVendors: "सक्रिय विक्रेता",
      activeVendorsHint: "वर्तमान वाणिज्यिक भागीदार",
      inactiveVendors: "निष्क्रिय विक्रेता",
      inactiveVendorsHint: "निलंबित या बंद खाते",
      inventoryGoodsVendors: "इन्वेंटरी माल विक्रेता",
      inventoryGoodsVendorsHint: "सीधी इन्वेंटरी खरीद",
      searchPlaceholder: "नाम, ईमेल, फ़ोन या GST द्वारा विक्रेता खोजें..."
    },
    suppliers: {
      title: "आपूर्तिकर्ता निर्देशिका",
      subtitle: "दवा आपूर्तिकर्ताओं, संपर्कों और आपूर्ति इतिहास को प्रबंधित करें",
      addSupplier: "आपूर्तिकर्ता जोड़ें",
      totalSuppliers: "कुल आपूर्तिकर्ता",
      activeSuppliers: "सक्रिय आपूर्तिकर्ता",
      inactiveSuppliers: "निष्क्रिय आपूर्तिकर्ता",
      searchPlaceholder: "नाम, संपर्क, फ़ोन या ईमेल द्वारा आपूर्तिकर्ता खोजें..."
    }
  },
  pharmacyBilling: {
    title: "बिलिंग और भुगतान",
    subtitle: "कर और छूट गणना के साथ दवा चालान तैयार करें",
    fetchDispenseApi: "वितरण API प्राप्त करें",
    dispenseQueue: "वितरण कतार",
    downloadInvoice: "फार्मेसी चालान डाउनलोड करें",
    createInvoice: "चालान बनाएं",
    createInvoiceSubtitle: "प्रिस्क्रिप्शन या मरीज़ चुनें, दवाएं जोड़ें और बिल तैयार करें।",
    prescriptionOptional: "प्रिस्क्रिप्शन (वैकल्पिक)",
    selectPrescriptionOptional: "प्रिस्क्रिप्शन चुनें (वैकल्पिक)",
    patientName: "मरीज़ का नाम",
    selectPatient: "मरीज़ चुनें",
    paymentMethod: "भुगतान का तरीका",
    paymentStatus: "भुगतान स्थिति",
    cash: "नकद",
    card: "कार्ड",
    upi: "UPI",
    medicineItems: "दवा आइटम",
    item: "आइटम",
    items: "आइटम",
    addMedicine: "दवा जोड़ें",
    noMedicineItems: 'अभी तक कोई दवा आइटम नहीं जोड़ा गया है। जोड़ने के लिए ऊपर "+ दवा जोड़ें" पर क्लिक करें।',
    taxPercent: "कर % (अधिकतम 100%)",
    discountPercent: "छूट % (अधिकतम 100%)",
    finalAmount: "अंतिम राशि",
    generateInvoice: "चालान तैयार करें",
    table: {
      invoice: "चालान",
      patient: "मरीज़",
      medicines: "दवाएं",
      amount: "राशि",
      discount: "छूट",
      method: "तरीका",
      status: "स्थिति",
      date: "तारीख",
      actions: "कार्रवाई",
      walkInPatient: "वॉक-इन मरीज़"
    },
    stats: {
      totalInvoices: "कुल चालान",
      totalInvoicesHint: "उत्पन्न बिल रिकॉर्ड",
      totalRevenue: "कुल राजस्व",
      totalRevenueHint: "कुल एकत्रित और लंबित",
      paidInvoices: "भुगतान किए गए चालान",
      paidInvoicesHint: "निपटाए गए बिल",
      pendingPayment: "लंबित भुगतान",
      pendingPaymentHint: "निपटान की प्रतीक्षा है",
      awaitingDispense: "वितरण की प्रतीक्षा"
    },
    viewModal: {
      title: "चालान विवरण",
      subtitle: "मदवार बिलिंग विवरण और मरीज़ रिकॉर्ड",
      fetching: "चालान विवरण प्राप्त हो रहा है...",
      invoiceDate: "चालान तारीख",
      prescriptionId: "प्रिस्क्रिप्शन आईडी",
      invoiceNumber: "चालान संख्या",
      itemizedBreakdown: "दवाओं का मदवार विवरण",
      medicine: "दवा",
      unitPrice: "इकाई मूल्य",
      qty: "मात्रा",
      totalPrice: "कुल मूल्य",
      subtotal: "उप-योग:",
      discount: "छूट",
      gstTax: "GST / कर",
      totalAmountPaid: "कुल भुगतान राशि:",
      close: "बंद करें"
    }
  },
  pharmacyReports: {
    title: "रिपोर्ट्स और विश्लेषण",
    subtitle: "बिक्री, इन्वेंटरी, समाप्ति और लाभ/हानि विवरण",
    downloadReport: "रिपोर्ट डाउनलोड करें",
    downloading: "डाउनलोड हो रहा है...",
    period: "अवधि",
    format: "प्रारूप",
    tabs: {
      sales: "बिक्री विश्लेषण",
      inventory: "इन्वेंटरी प्रवाह",
      expiry: "समाप्ति विश्लेषण",
      profitLoss: "लाभ और हानि",
      consumption: "खपत और रुझान",
      fastMoving: "तेजी से बिकने वाली"
    },
    periods: {
      all: "सभी अवधि",
      daily: "दैनिक",
      weekly: "साप्ताहिक",
      monthly: "मासिक",
      yearly: "वार्षिक"
    }
  },
  pharmacyCategories: {
    all: "सभी",
    general: "सामान्य",
    tablet: "टैबलेट",
    capsule: "कैप्सूल",
    syrup: "सिरप",
    injection: "इंजेक्शन",
    ointment: "मलहम",
    drops: "ड्रॉप्स",
    inhaler: "इन्हेलर",
    lotion: "लोशन",
    powder: "पाउडर",
    cream: "क्रीम",
    gel: "जेल",
    antibiotic: "एंटीबायोटिक",
    cardiac: "कार्डियक",
    diabetic: "मधुमेह",
    analgesic: "दर्द निवारक",
    antiviral: "एंटीवायरल",
    antifungal: "एंटीफंगल",
    vitamins: "विटामिन और सप्लीमेंट्स"
  },
  pharmacyStatus: {
    inStock: "स्टॉक में",
    lowStock: "कम स्टॉक",
    expired: "समाप्त",
    expiringSoon: "जल्द समाप्त",
    outOfStock: "स्टॉक समाप्त",
    active: "सक्रिय",
    inactive: "निष्क्रिय",
    approved: "स्वीकृत",
    rejected: "अस्वीकृत",
    pending: "लंबित",
    completed: "पूर्ण",
    cancelled: "रद्द",
    delivered: "वितरित",
    inTransit: "रास्ते में",
    ordered: "ऑर्डर किया गया"
  }
};

export const pharmacyMr = {
  pharmacyMedicines: {
    pageTitle: "औषध व्यवस्थापन",
    pageSubtitle: "औषध सूची, स्टॉक आणि कालबाह्यता स्थिती व्यवस्थापित करा",
    addMedicine: "औषध जोडा",
    bulkAdd: "मोठ्या प्रमाणात जोडा",
    downloadTemplate: "टेम्पलेट डाउनलोड करा",
    downloadTemplateTitle: "मोठ्या प्रमाणात अपलोड टेम्पलेट मिळवा",
    uploadTitle: "भरलेली टेम्पलेट फाईल अपलोड करा",
    uploadMedicines: "औषधे अपलोड करा",
    exportTitle: "औषधांची यादी निर्यात करा",
    exportMedicines: "औषधे निर्यात करा",
    exportExcel: "एक्सेल (.xlsx) म्हणून निर्यात करा",
    exportPdf: "पीडीएफ (.pdf) निर्यात करा",
    editTitle: "औषध संपादित करा",
    deleteTitle: "औषध हटवा",
    viewTitle: "तपशील पहा",
    deleteConfirmTitle: "औषध हटवा",
    deleteConfirmText: "तुम्हाला नक्की काढून टाकायचे आहे का",
    stats: {
      total: "एकूण औषधे",
      totalHint: "सध्याची कॅटलॉग संख्या",
      inStock: "स्टॉकमध्ये",
      inStockHint: "वितरणासाठी उपलब्ध",
      lowStock: "कमी स्टॉक सूचना",
      lowStockHint: "पुन्हा ऑर्डर करण्याची गरज",
      expired: "कालबाह्य / लवकरच कालबाह्य",
      expiredHint: "बॅच कालबाह्यता तारखा तपासा"
    },
    filters: {
      searchPlaceholder: "औषध, बॅच, पुरवठादार शोधा...",
      categoryLabel: "श्रेणी",
      filterAlerts: "सूचना फिल्टर:",
      allMedicines: "सर्व औषधे",
      lowStock: "कमी स्टॉक",
      expiryAlerts: "कालबाह्यता सूचना",
      expiringSoon: "लवकरच कालबाह्य"
    },
    table: {
      name: "औषध",
      batch: "बॅच",
      expiryDate: "कालबाह्यता",
      price: "किंमत",
      stockQuantity: "प्रमाण",
      status: "सूचना / स्थिती",
      supplier: "पुरवठादार",
      actions: "कृती",
      emptyText: "कॅटलॉगमध्ये कोणतीही औषधे सापडली नाहीत."
    },
    modal: {
      addTitle: "नवीन औषध जोडा",
      editTitle: "औषध संपादित करा",
      viewTitle: "औषध तपशील",
      medicineName: "औषधाचे नाव",
      genericName: "जेनेरिक नाव",
      barcode: "बारकोड",
      batchNumber: "बॅच क्रमांक",
      category: "श्रेणी",
      unit: "एकक (Unit)",
      unitPrice: "किंमत (रु.)",
      stockQuantity: "स्टॉक प्रमाण",
      reorderLevel: "पुन्हा ऑर्डर स्तर",
      expiryDate: "कालबाह्यता तारीख",
      manufacturer: "उत्पादक",
      supplier: "पुरवठादार",
      description: "वर्णन",
      skuCode: "SKU कोड",
      cancel: "रद्द करा",
      save: "औषध जतन करा",
      saving: "जतन करत आहे...",
      delete: "हटवा",
      deleting: "हटवत आहे..."
    }
  },
  pharmacyPrescriptions: {
    pageTitle: "प्रिस्क्रिप्शन व्यवस्थापन",
    pageSubtitle: "औषध मॅपिंगसह प्रिस्क्रिप्शन सत्यापित आणि पूर्ण करा",
    stats: {
      total: "एकूण प्रिस्क्रिप्शन",
      totalHint: "रांग आणि इतिहास एकूण",
      approved: "मंजूर",
      approvedHint: "वितरणासाठी तयार",
      pending: "प्रलंबित",
      pendingHint: "पडताळणीची प्रतीक्षा आहे",
      completed: "पूर्ण",
      completedHint: "रुग्णाला वितरित केले"
    },
    filters: {
      searchPlaceholder: "प्रिस्क्रिप्शन, रुग्ण, डॉक्टर शोधा...",
      statusLabel: "स्थिती"
    },
    table: {
      prescriptionId: "प्रिस्क्रिप्शन",
      patient: "रुग्ण",
      doctor: "डॉक्टर",
      date: "तारीख",
      medicinesCount: "औषधे",
      status: "स्थिती",
      actions: "कृती",
      emptyText: "रांगेत कोणतेही प्रिस्क्रिप्शन आढळले नाही.",
      viewDetails: "तपशील पहा"
    },
    medValidation: {
      expired: "कालबाह्य",
      outOfStock: "स्टॉक संपला",
      lowStock: "कमी स्टॉक",
      available: "उपलब्ध",
      notFound: "कॅटलॉगमध्ये आढळले नाही"
    }
  },
  pharmacyPurchases: {
    pageTitle: "खरेदी व्यवस्थापन",
    pageSubtitle: "औषध खरेदी ऑर्डर तयार करा आणि निरीक्षण करा",
    listView: "यादी दृश्य",
    gridView: "ग्रिड दृश्य",
    newOrder: "नवीन खरेदी ऑर्डर",
    stats: {
      totalOrders: "एकूण ऑर्डर",
      totalOrdersHint: "तयार केलेल्या सर्व ऑर्डर",
      inTransit: "मार्गावर",
      inTransitHint: "डिलिव्हरीची प्रतीक्षा आहे",
      delivered: "वितरित",
      deliveredHint: "प्राप्त स्टॉक",
      pending: "प्रलंबित",
      pendingHint: "मंजुरीची प्रतीक्षा आहे",
      pendingOrders: "प्रलंबित ऑर्डर",
      pendingOrdersHint: "डिलिव्हरीची प्रतीक्षा आहे",
      completedOrders: "पूर्ण ऑर्डर",
      completedOrdersHint: "प्राप्त स्टॉक",
      totalSpend: "एकूण खर्च",
      totalSpendHint: "एकूण ऑर्डर खर्च"
    },
    filters: {
      searchPlaceholder: "खरेदी ऑर्डर, पुरवठादार शोधा...",
      statusLabel: "स्थिती"
    },
    table: {
      orderId: "ऑर्डर आयडी",
      supplier: "पुरवठादार",
      orderDate: "ऑर्डर तारीख",
      itemsCount: "वस्तू",
      totalAmount: "एकूण रक्कम",
      deliveryStatus: "डिलिव्हरी स्थिती",
      actions: "कृती",
      emptyText: "कोणतीही खरेदी ऑर्डर आढळली नाही."
    },
    createOrder: {
      title: "खरेदी ऑर्डर तयार करा",
      supplier: "पुरवठादार",
      selectSupplier: "पुरवठादार निवडा",
      medicine: "औषध",
      selectMedicine: "औषध निवडा",
      quantity: "प्रमाण",
      price: "किंमत (रु.)",
      addItem: "वस्तू जोडा",
      notes: "नोंदी",
      cancel: "रद्द करा",
      create: "ऑर्डर तयार करा"
    }
  },
  pharmacyDashboard: {
    title: "फार्मसी डॅशबोर्ड",
    subtitle: "केंद्रीकृत फार्मसी कामकाज आणि माहिती",
    filterLabel: "फिल्टर:",
    periods: {
      today: "आज",
      last7Days: "मागील 7 दिवस",
      last30Days: "मागील 30 दिवस",
      monthToDate: "महिन्यापासून आजपर्यंत",
      thisMonth: "या महिन्यात",
      last3Months: "मागील 3 महिने",
      overall: "एकूण",
      customRange: "सानुकूल कालावधी"
    },
    stats: {
      totalMedicines: "एकूण औषधे",
      totalMedicinesHint: "सध्याची कॅटलॉग संख्या",
      expiryAlerts: "कालबाह्यता सूचना",
      expiryAlertsHint: "कालबाह्य आणि जवळ आलेली",
      todaySales: "आजची विक्री",
      todaySalesHint: "आजचे बिल संकलन",
      monthlySales: "मासिक विक्री",
      monthlySalesHint: "निवडलेल्या फिल्टरचा महसूल",
      pendingPurchases: "प्रलंबित खरेदी",
      pendingPurchasesHint: "पूर्णतेची प्रतीक्षा",
      totalSuppliers: "एकूण पुरवठादार",
      totalSuppliersHint: "सक्रिय पुरवठादार नेटवर्क",
      todayRevenue: "आजचा महसूल",
      sevenDaysRevenue: "7 दिवसांचा महसूल",
      monthlyRevenue: "मासिक महसूल",
      customRevenue: "सानुकूल कालावधी महसूल",
      totalRevenue: "एकूण महसूल",
      selectedFilterRevenue: "निवडलेल्या फिल्टरचा महसूल",
      pendingPrescriptions: "प्रलंबित प्रिस्क्रिप्शन",
      pendingPrescriptionsHint: "आजची आणि प्रलंबित रांग",
      lowStockAlerts: "कमी स्टॉक सूचना",
      lowStockAlertsHint: "पुन्हा ऑर्डरकडे लक्ष आवश्यक"
    },
    alerts: {
      expiredTitle: "कालबाह्य औषधे (गंभीर)",
      lowStockTitle: "कमी स्टॉक / स्टॉक संपला",
      needsAction: "कृती आवश्यक",
      reorderRequired: "पुन्हा ऑर्डर आवश्यक"
    }
  },
  pharmacyInventory: {
    title: "इन्व्हेंटरी व्यवस्थापन",
    subtitle: "स्टॉक हालचाल, थ्रेशोल्ड अलर्ट आणि एक्सपायरी पाइपलाइन ट्रॅक करा",
    refreshTitle: "इन्व्हेंटरी डेटा रिफ्रेश करा",
    tabs: {
      dashboard: "डॅशबोर्ड",
      inventoryMovements: "इन्व्हेंटरी आणि स्टॉक हालचाली",
      salesReport: "विक्री अहवाल",
      stock: "स्टॉक इन्व्हेंटरी",
      suppliers: "पुरवठादार",
      vendors: "विक्रेते",
      transactions: "स्टॉक व्यवहार",
      alerts: "स्टॉक सूचना",
      warehouses: "गोदामे"
    },
    stats: {
      totalItems: "एकूण वस्तू",
      totalItemsHint: "इन्व्हेंटरीमध्ये ट्रॅक केले",
      lowStock: "कमी स्टॉक",
      lowStockCount: "कमी स्टॉक वस्तू",
      lowStockCountHint: "पुन्हा ऑर्डर आवश्यक",
      outOfStock: "स्टॉक संपला",
      expiringSoon: "लवकरच कालबाह्य",
      stockAlerts: "स्टॉक सूचना",
      activeWarehouseUnits: "सक्रिय गोदाम युनिट्स",
      totalSuppliers: "एकूण पुरवठादार",
      totalSuppliersHint: "सक्रिय पुरवठादार",
      totalVendors: "एकूण विक्रेते",
      totalStockQuantity: "एकूण स्टॉक प्रमाण",
      totalInventoryValue: "एकूण इन्व्हेंटरी मूल्य",
      inventoryValue: "इन्व्हेंटरी मूल्य",
      inventoryValueHint: "अंदाजे एकूण खर्च"
    },
    dashboard: {
      lowStockTitle: "कमी स्टॉक थ्रेशोल्ड अलर्ट",
      lowStockSubtitle: "स्टॉक भरण्याची आवश्यकता असलेली औषधे",
      viewAll: "सर्व पहा",
      noLowStock: "कोणतेही कमी स्टॉक अलर्ट नाहीत.",
      inStock: "स्टॉकमध्ये",
      limit: "मर्यादा",
      restock: "रीस्टॉक",
      expiryTitle: "आगामी एक्सपायरी पाइपलाइन",
      expirySubtitle: "जवळ आलेल्या आणि कालबाह्य बॅचचे निरीक्षण",
      noExpiring: "कोणतीही कालबाह्य होणारी औषधे नाहीत.",
      expires: "कालबाह्य",
      expired: "कालबाह्य झाले",
      daysLeft: "दिवस बाकी",
      dispose: "विल्हेवाट"
    },
    hub: {
      title: "इन्व्हेंटरी कॅटलॉग आणि स्टॉक मूव्हमेंट हब",
      products: "उत्पादने",
      subtitle: "रिअल-टाइम उपलब्ध स्टॉक, इनवर्ड/आउटवर्ड ऑडिट लेजर आणि रीऑर्डर अलर्टचे स्पष्ट व्यवस्थापन.",
      logMovement: "स्टॉक हालचाल नोंदवा",
      addProduct: "नवीन उत्पादन जोडा",
      catalogProducts: "कॅटलॉग उत्पादने",
      catalogProductsHint: "नोंदणीकृत औषध SKU",
      stockOnHand: "उपलब्ध स्टॉक",
      stockOnHandHint: "एकूण भौतिक युनिट्स",
      inwardRestocks: "इनवर्ड रीस्टॉक (+)",
      inwardRestocksHint: "विक्रेत्यांकडून प्राप्त युनिट्स",
      outwardIssued: "आउटवर्ड जारी (-)",
      outwardIssuedHint: "वितरित / जारी युनिट्स",
      reorderAlerts: "रीऑर्डर अलर्ट",
      reorderAlertsHint: "सुरक्षा मर्यादेवर किंवा खाली",
      currentCatalog: "सध्याचा स्टॉक कॅटलॉग",
      movementLedger: "स्टॉक मूव्हमेंट लेजर",
      lowStockAlertsTab: "कमी स्टॉक आणि रीऑर्डर अलर्ट",
      downloadTemplate: "टेम्पलेट डाउनलोड करा",
      uploadStock: "स्टॉक अपलोड करा",
      exportStock: "स्टॉक निर्यात करा",
      exportExcel: "Excel (.xlsx) म्हणून निर्यात करा",
      exportPdf: "PDF (.pdf) निर्यात / प्रिंट करा",
      showingItems: "दाखवत आहे"
    },
    salesReport: {
      title: "विक्री अहवाल विश्लेषण",
      subtitle: "फार्मसी विक्री एंडपॉइंटवरून थेट मिळवलेला लाइव्ह अहवाल डेटा",
      updating: "अहवाल अपडेट होत आहे...",
      liveBadge: "लाइव्ह विक्री विश्लेषण",
      period: "कालावधी",
      daily: "दैनिक",
      weekly: "साप्ताहिक",
      monthly: "मासिक",
      yearly: "वार्षिक",
      allTime: "सर्व वेळ",
      totalSales: "एकूण विक्री",
      noRevenue: "कोणताही महसूल नोंदवला नाही",
      grossVolume: "एकूण विक्री प्रमाण",
      invoiceCount: "बीजक संख्या",
      invoices: "बीजके",
      totalTransactions: "एकूण बिलिंग व्यवहार",
      avgTicketSize: "सरासरी तिकीट आकार",
      avgPerInvoice: "प्रति बीजक सरासरी",
      topMedicines: "शीर्ष औषधे",
      ranked: "क्रमवारीत",
      leadingItems: "आघाडीच्या विक्री वस्तू",
      topTableTitle: "महसूल आणि प्रमाणानुसार शीर्ष औषधे",
      medicineName: "औषधाचे नाव",
      quantitySold: "विकलेले प्रमाण",
      totalRevenue: "एकूण महसूल",
      avgPriceUnit: "सरासरी किंमत / युनिट",
      units: "युनिट्स",
      retry: "पुन्हा प्रयत्न करा"
    },
    warehouses: {
      totalWarehouses: "एकूण गोदामे",
      activeCount: "सक्रिय संख्या",
      inactiveCount: "निष्क्रिय संख्या",
      heading: "साठवणूक गोदामे आणि उप-डेपो",
      addWarehouse: "गोदाम जोडा",
      emptyText: "अद्याप कोणतेही गोदाम युनिट नोंदवलेले नाही.",
      name: "गोदामाचे नाव",
      location: "भौतिक ठिकाण",
      capacity: "स्लॉट क्षमता",
      slots: "स्लॉट्स",
      status: "स्थिती",
      actions: "कृती",
      active: "सक्रिय",
      inactive: "निष्क्रिय"
    },
    vendors: {
      title: "अधिकृत विक्रेता निर्देशिका",
      subtitle: "व्यावसायिक विक्रेता खाती, सेवा प्रदाते, GST नोंदी आणि करार प्रोफाइल व्यवस्थापित करा",
      listView: "यादी दृश्य",
      gridView: "ग्रिड दृश्य",
      addVendor: "विक्रेता जोडा",
      totalVendors: "एकूण विक्रेते",
      totalVendorsHint: "नोंदणीकृत विक्रेता खाती",
      activeVendors: "सक्रिय विक्रेते",
      activeVendorsHint: "सध्याचे व्यावसायिक भागीदार",
      inactiveVendors: "निष्क्रिय विक्रेते",
      inactiveVendorsHint: "निलंबित किंवा बंद खाती",
      inventoryGoodsVendors: "इन्व्हेंटरी माल विक्रेते",
      inventoryGoodsVendorsHint: "थेट इन्व्हेंटरी खरेदी",
      searchPlaceholder: "नाव, ईमेल, फोन किंवा GST द्वारे विक्रेता शोधा..."
    },
    suppliers: {
      title: "पुरवठादार निर्देशिका",
      subtitle: "औषध पुरवठादार, संपर्क आणि पुरवठा इतिहास व्यवस्थापित करा",
      addSupplier: "पुरवठादार जोडा",
      totalSuppliers: "एकूण पुरवठादार",
      activeSuppliers: "सक्रिय पुरवठादार",
      inactiveSuppliers: "निष्क्रिय पुरवठादार",
      searchPlaceholder: "नाव, संपर्क, फोन किंवा ईमेल द्वारे पुरवठादार शोधा..."
    }
  },
  pharmacyBilling: {
    title: "बिलिंग आणि पेमेंट्स",
    subtitle: "कर आणि सवलत गणनेसह औषध बीजक तयार करा",
    fetchDispenseApi: "वितरण API मिळवा",
    dispenseQueue: "वितरण रांग",
    downloadInvoice: "फार्मसी बीजक डाउनलोड करा",
    createInvoice: "बीजक तयार करा",
    createInvoiceSubtitle: "प्रिस्क्रिप्शन किंवा रुग्ण निवडा, औषधे जोडा आणि बिल तयार करा.",
    prescriptionOptional: "प्रिस्क्रिप्शन (पर्यायी)",
    selectPrescriptionOptional: "प्रिस्क्रिप्शन निवडा (पर्यायी)",
    patientName: "रुग्णाचे नाव",
    selectPatient: "रुग्ण निवडा",
    paymentMethod: "पेमेंट पद्धत",
    paymentStatus: "पेमेंट स्थिती",
    cash: "रोख",
    card: "कार्ड",
    upi: "UPI",
    medicineItems: "औषध वस्तू",
    item: "वस्तू",
    items: "वस्तू",
    addMedicine: "औषध जोडा",
    noMedicineItems: 'अद्याप कोणतेही औषध जोडलेले नाही. जोडण्यासाठी वरील "+ औषध जोडा" वर क्लिक करा.',
    taxPercent: "कर % (कमाल 100%)",
    discountPercent: "सवलत % (कमाल 100%)",
    finalAmount: "अंतिम रक्कम",
    generateInvoice: "बीजक तयार करा",
    table: {
      invoice: "बीजक",
      patient: "रुग्ण",
      medicines: "औषधे",
      amount: "रक्कम",
      discount: "सवलत",
      method: "पद्धत",
      status: "स्थिती",
      date: "तारीख",
      actions: "कृती",
      walkInPatient: "वॉक-इन रुग्ण"
    },
    stats: {
      totalInvoices: "एकूण बीजक",
      totalInvoicesHint: "तयार झालेले बिल रेकॉर्ड",
      totalRevenue: "एकूण महसूल",
      totalRevenueHint: "एकूण गोळा केलेले आणि प्रलंबित",
      paidInvoices: "भरलेले बीजक",
      paidInvoicesHint: "पूर्ण झालेले बिल",
      pendingPayment: "प्रलंबित पेमेंट",
      pendingPaymentHint: "निकालाची प्रतीक्षा आहे",
      awaitingDispense: "वितरणाची प्रतीक्षा"
    },
    viewModal: {
      title: "बीजक तपशील",
      subtitle: "तपशीलवार बिलिंग आणि रुग्ण रेकॉर्ड",
      fetching: "बीजक तपशील मिळवत आहे...",
      invoiceDate: "बीजक तारीख",
      prescriptionId: "प्रिस्क्रिप्शन आयडी",
      invoiceNumber: "बीजक क्रमांक",
      itemizedBreakdown: "औषधांचा तपशील",
      medicine: "औषध",
      unitPrice: "युनिट किंमत",
      qty: "प्रमाण",
      totalPrice: "एकूण किंमत",
      subtotal: "उप-एकूण:",
      discount: "सवलत",
      gstTax: "GST / कर",
      totalAmountPaid: "एकूण भरलेली रक्कम:",
      close: "बंद करा"
    }
  },
  pharmacyReports: {
    title: "अहवाल आणि विश्लेषण",
    subtitle: "विक्री, इन्व्हेंटरी, कालबाह्यता आणि नफा/तोटा माहिती",
    downloadReport: "अहवाल डाउनलोड करा",
    downloading: "डाउनलोड होत आहे...",
    period: "कालावधी",
    format: "प्रारूप",
    tabs: {
      sales: "विक्री विश्लेषण",
      inventory: "इन्व्हेंटरी प्रवाह",
      expiry: "कालबाह्यता विश्लेषण",
      profitLoss: "नफा आणि तोटा",
      consumption: "वापर आणि कल",
      fastMoving: "जलद विक्री होणारी"
    },
    periods: {
      all: "सर्व कालावधी",
      daily: "दैनंदिन",
      weekly: "साप्ताहिक",
      monthly: "मासिक",
      yearly: "वार्षिक"
    }
  },
  pharmacyCategories: {
    all: "सर्व",
    general: "सामान्य",
    tablet: "गोळी (टॅबलेट)",
    capsule: "कॅप्सूल",
    syrup: "सिरप",
    injection: "इंजेक्शन",
    ointment: "मलम",
    drops: "ड्रॉप्स",
    inhaler: "इन्हेलर",
    lotion: "लोशन",
    powder: "पावडर",
    cream: "क्रीम",
    gel: "जेल",
    antibiotic: "अँटिबायोटिक",
    cardiac: "हृदय विकार",
    diabetic: "मधुमेह",
    analgesic: "वेदना शामक",
    antiviral: "अँटीव्हायरल",
    antifungal: "अँटीफंगल",
    vitamins: "जीवनसत्त्वे आणि सप्लिमेंट्स"
  },
  pharmacyStatus: {
    inStock: "स्टॉकमध्ये",
    lowStock: "कमी स्टॉक",
    expired: "कालबाह्य",
    expiringSoon: "लवकरच कालबाह्य",
    outOfStock: "स्टॉक संपला",
    active: "सक्रिय",
    inactive: "निष्क्रिय",
    approved: "मंजूर",
    rejected: "नाकारले",
    pending: "प्रलंबित",
    completed: "पूर्ण",
    cancelled: "रद्द",
    delivered: "वितरित",
    inTransit: "मार्गावर",
    ordered: "ऑर्डर केलेले"
  }
};

// Register resource bundles with i18n
i18n.addResourceBundle('en', 'translation', pharmacyEn, true, true);
i18n.addResourceBundle('hi', 'translation', pharmacyHi, true, true);
i18n.addResourceBundle('mr', 'translation', pharmacyMr, true, true);

/** Helper function to translate category in UI */
export function translatePharmacyCategory(category: string | undefined, t: TFunction | ((k: string, fallback?: string) => string)): string {
  if (!category) return '';
  const key = category.toLowerCase().trim();
  if (key === 'all') return t('pharmacyCategories.all', 'All');
  return t(`pharmacyCategories.${key}`, category);
}

/** Helper function to translate statuses in UI */
export function translatePharmacyStatus(status: string | undefined, t: TFunction | ((k: string, fallback?: string) => string)): string {
  if (!status) return '';
  const key = status.toLowerCase().trim();
  switch (key) {
    case 'in stock':
      return t('pharmacyStatus.inStock', 'In Stock');
    case 'low stock':
      return t('pharmacyStatus.lowStock', 'Low Stock');
    case 'expired':
      return t('pharmacyStatus.expired', 'Expired');
    case 'expiring soon':
    case 'expiring':
      return t('pharmacyStatus.expiringSoon', 'Expiring Soon');
    case 'out of stock':
      return t('pharmacyStatus.outOfStock', 'Out of Stock');
    case 'active':
      return t('pharmacyStatus.active', 'Active');
    case 'inactive':
      return t('pharmacyStatus.inactive', 'Inactive');
    case 'approved':
      return t('pharmacyStatus.approved', 'Approved');
    case 'rejected':
      return t('pharmacyStatus.rejected', 'Rejected');
    case 'pending':
      return t('pharmacyStatus.pending', 'Pending');
    case 'completed':
      return t('pharmacyStatus.completed', 'Completed');
    case 'cancelled':
    case 'canceled':
      return t('pharmacyStatus.cancelled', 'Cancelled');
    case 'delivered':
    case 'received':
      return t('pharmacyStatus.delivered', 'Delivered');
    case 'in transit':
    case 'transit':
      return t('pharmacyStatus.inTransit', 'In Transit');
    case 'ordered':
      return t('pharmacyStatus.ordered', 'Ordered');
    case 'paid':
      return t('billingPage.statuses.paid', 'Paid');
    case 'unpaid':
    case 'due':
      return t('billingPage.statuses.unpaid', 'Unpaid');
    case 'partial':
    case 'partially paid':
    case 'partially_paid':
      return t('billingPage.statuses.partiallyPaid', 'Partial');
    case 'overdue':
      return t('billingPage.statuses.overdue', 'Overdue');
    case 'refunded':
    case 'refund':
      return t('billingPage.statuses.refunded', 'Refunded');
    default:
      return status;
  }
}
