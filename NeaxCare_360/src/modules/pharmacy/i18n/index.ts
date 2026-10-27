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
      reservedQuantity: "Reserved Quantity",
      availableQuantity: "Available Quantity",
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
      pendingHint: "Awaiting approval"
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
      totalSuppliersHint: "Active vendor network"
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
    subtitle: "Track stock levels, suppliers, and purchase workflows",
    tabs: {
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
      lowStockCount: "Low Stock Items",
      lowStockCountHint: "Reorder required",
      totalSuppliers: "Suppliers",
      totalSuppliersHint: "Active suppliers",
      inventoryValue: "Inventory Value",
      inventoryValueHint: "Estimated total cost"
    }
  },
  pharmacyBilling: {
    title: "Billing & Pharmacy Dispense",
    subtitle: "Generate medicine invoices & dispense prescriptions",
    fetchDispenseApi: "Refresh Queue",
    dispenseQueue: "Dispense Queue",
    downloadInvoice: "Download Pharmacy Invoice",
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
      reservedQuantity: "आरक्षित मात्रा",
      availableQuantity: "उपलब्ध मात्रा",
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
      pendingHint: "स्वीकृति की प्रतीक्षा है"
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
      totalSuppliersHint: "सक्रिय विक्रेता नेटवर्क"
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
    subtitle: "स्टॉक स्तर, आपूर्तिकर्ता और खरीद कार्यप्रवाह ट्रैक करें",
    tabs: {
      stock: "स्टॉक इन्वेंटरी",
      suppliers: "आपूर्तिकर्ता",
      vendors: "विक्रेता",
      transactions: "स्टॉक लेनदेन",
      alerts: "स्टॉक अलर्ट",
      warehouses: "गोदाम (Warehouses)"
    },
    stats: {
      totalItems: "कुल आइटम",
      totalItemsHint: "इन्वेंटरी में ट्रैक किए गए",
      lowStockCount: "कम स्टॉक आइटम",
      lowStockCountHint: "पुनः ऑर्डर आवश्यक",
      totalSuppliers: "आपूर्तिकर्ता",
      totalSuppliersHint: "सक्रिय आपूर्तिकर्ता",
      inventoryValue: "इन्वेंटरी मूल्य",
      inventoryValueHint: "अनुमानित कुल लागत"
    }
  },
  pharmacyBilling: {
    title: "बिलिंग और फार्मेसी वितरण",
    subtitle: "दवा चालान बनाएं और प्रिस्क्रिप्शन वितरित करें",
    fetchDispenseApi: "वितरण API प्राप्त करें",
    dispenseQueue: "वितरण कतार",
    downloadInvoice: "फार्मेसी चालान डाउनलोड करें",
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
      reservedQuantity: "आरक्षित प्रमाण",
      availableQuantity: "उपलब्ध प्रमाण",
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
      pendingHint: "मंजुरीची प्रतीक्षा आहे"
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
      totalSuppliersHint: "सक्रिय पुरवठादार नेटवर्क"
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
    subtitle: "स्टॉक पातळी, पुरवठादार आणि खरेदी कार्यप्रवाह ट्रॅक करा",
    tabs: {
      stock: "स्टॉक इन्व्हेंटरी",
      suppliers: "पुरवठादार",
      vendors: "विक्रेते",
      transactions: "स्टॉक व्यवहार",
      alerts: "स्टॉक सूचना",
      warehouses: "गोदामे (Warehouses)"
    },
    stats: {
      totalItems: "एकूण वस्तू",
      totalItemsHint: "इन्व्हेंटरीमध्ये ट्रॅक केले",
      lowStockCount: "कमी स्टॉक वस्तू",
      lowStockCountHint: "पुन्हा ऑर्डर आवश्यक",
      totalSuppliers: "पुरवठादार",
      totalSuppliersHint: "सक्रिय पुरवठादार",
      inventoryValue: "इन्व्हेंटरी मूल्य",
      inventoryValueHint: "अंदाजे एकूण खर्च"
    }
  },
  pharmacyBilling: {
    title: "बिलिंग आणि फार्मसी वितरण",
    subtitle: "औषध बीजक तयार करा आणि प्रिस्क्रिप्शन वितरित करा",
    fetchDispenseApi: "वितरण API मिळवा",
    dispenseQueue: "वितरण रांग",
    downloadInvoice: "फार्मसी बीजक डाउनलोड करा",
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
