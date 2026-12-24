// controllers/emailController.js (Brevo Transactional Email)
const mailer = require("../utils/brevoMailer");
const { render } = require("@react-email/render");
const PDFGenerator = require("../services/pdfGenerator.js");
const prisma = require("../utils/db");

const emailTemplates = {
  verification: require("../emails/verification-email.jsx").VerificationEmail,
  welcome: require("../emails/welcome-email.jsx").WelcomeEmail,
  passwordResetConfirmation:
    require("../emails/password-reset-confirmation-email.jsx")
      .PasswordResetConfirmationEmail,
  orderConfirmation: require("../emails/order-confirmation-email.jsx"),
};

const fromAddresses = {
  verification:
    process.env.EMAIL_FROM_VERIFICATION ||
    "Junior Master BD <noreply@juniormasterbd.com>",
  welcome:
    process.env.EMAIL_FROM_WELCOME ||
    "Junior Master BD <info@juniormasterbd.com>",
  passwordResetConfirmation:
    process.env.EMAIL_FROM_RESET ||
    "Junior Master BD <noreply@juniormasterbd.com>",
  orderConfirmation:
    process.env.EMAIL_FROM_ORDER ||
    "Junior Master BD <orders@juniormasterbd.com>",
  bulk:
    process.env.EMAIL_FROM_BULK ||
    "Junior Master BD <noreply@juniormasterbd.com>",
};

async function getDynamicStoreInfo() {
  try {
    const [contact, settings] = await Promise.all([
      prisma.contactUs.findFirst(),
      prisma.storeSetting.findUnique({ where: { id: 1 } }),
    ]);
    return {
      siteTitle: settings?.siteTitle || contact?.title || "Junior Master BD",
      phone: contact?.phone_number || contact?.telephone || "",
      email: contact?.primary_email || contact?.secondary_email || process.env.BREVO_SENDER_EMAIL || "info@juniormasterbd.com",
      address: contact?.address || "Dhaka, Bangladesh",
      logo: settings?.logo || "/logo",
    };
  } catch (_) {
    return {
      siteTitle: "Junior Master BD",
      phone: "",
      email: process.env.BREVO_SENDER_EMAIL || "info@juniormasterbd.com",
      address: "Dhaka, Bangladesh",
      logo: "/logo",
    };
  }
}

// Direct function to send order confirmation without HTTP roundtrips
exports.sendOrderConfirmationDirect = async (orderData) => {
  const {
    orderNumber,
    customer,
    shippingAddress,
    orderItems,
    orderDate,
    totalAmount,
    discount,
    voucher_promo,
    tax,
    shippingCost,
    grandTotal,
    paidAmount,
    dueAmount,
    note,
    paymentMethod,
    status,
  } = orderData;

  if (
    !orderNumber ||
    !customer?.email ||
    !orderItems ||
    orderItems.length === 0
  ) {
    console.warn("sendOrderConfirmationDirect: Missing required order details");
    return;
  }

  const estimatedDelivery = new Date(
    new Date(orderDate || Date.now()).getTime() + 5 * 24 * 60 * 60 * 1000,
  ).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const formattedOrderItems = orderItems.map((item) => {
    const variant = item.productVariant || item.variant || null;
    let vDetails = null;
    if (variant) {
      const vAttrs = variant.attributes
        ? typeof variant.attributes === "string"
          ? JSON.parse(variant.attributes)
          : variant.attributes
        : null;
      if (vAttrs && typeof vAttrs === "object") {
        vDetails = Object.values(vAttrs).join(", ");
      } else {
        vDetails =
          variant.title ||
          variant.name ||
          variant.color ||
          variant.size ||
          null;
      }
    }
    if (!vDetails && item.variantType) {
      vDetails = item.variantType;
    }

    const rawName =
      item.product?.productName || item.productName || item.name || "Product";
    let displayName = rawName;
    if (vDetails && !rawName.includes(`(${vDetails})`)) {
      displayName = `${rawName} (${vDetails})`;
    }

    const finalSku = item.sku || variant?.sku || item.product?.sku || "N/A";

    return {
      ...item,
      product: {
        ...(item.product || {}),
        productName: displayName,
        sku: finalSku,
      },
      productName: displayName,
      sku: finalSku,
    };
  });

  const productsForPdf = formattedOrderItems.map((item) => ({
    name: item.productName,
    sku: item.sku,
    quantity: item.quantity,
    price: parseFloat(item.unitPrice || 0),
    lineTotal: parseFloat(item.lineTotal || 0),
  }));

  let pdfAttachment = null;
  try {
    const pdfBuffer = await PDFGenerator.generateOrderReceipt({
      orderNumber,
      customerName: customer?.fullName,
      customerEmail: customer?.email,
      customerPhone: customer?.phone,
      orderDate: new Date(orderDate || Date.now()).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      products: productsForPdf,
      subtotal: parseFloat(totalAmount || 0),
      discount: parseFloat(discount || 0),
      voucher_promo: parseFloat(voucher_promo || 0),
      tax: parseFloat(tax || 0),
      shippingCost: parseFloat(shippingCost || 0),
      grandTotal: parseFloat(grandTotal || 0),
      paidAmount: parseFloat(paidAmount || 0),
      dueAmount: parseFloat(dueAmount || 0),
      paymentMethod,
      shippingAddress: {
        recipientName: shippingAddress?.recipientName,
        phoneNumber: shippingAddress?.phoneNumber,
        address: shippingAddress?.address,
        city: shippingAddress?.city,
        upazila: shippingAddress?.upazila,
        district: shippingAddress?.district,
        postalCode: shippingAddress?.postalCode,
        country: shippingAddress?.country || "Bangladesh",
      },
      note,
    });

    pdfAttachment = {
      filename: `Junior_Master_BD_Order_${orderNumber}.pdf`,
      content: pdfBuffer.toString("base64"),
      contentType: "application/pdf",
    };
  } catch (pdfError) {
    console.error("Error generating PDF:", pdfError);
  }

  const emailHtml = await render(
    emailTemplates.orderConfirmation({
      orderNumber,
      customer,
      shippingAddress,
      orderItems: formattedOrderItems,
      orderDate,
      totalAmount: parseFloat(totalAmount || 0),
      discount: parseFloat(discount || 0),
      voucher_promo: parseFloat(voucher_promo || 0),
      tax: parseFloat(tax || 0),
      shippingCost: parseFloat(shippingCost || 0),
      grandTotal: parseFloat(grandTotal || 0),
      paidAmount: parseFloat(paidAmount || 0),
      dueAmount: parseFloat(dueAmount || 0),
      note,
      paymentMethod,
      status,
      estimatedDelivery,
    }),
  );

    const emailOptions = {
      from: fromAddresses.orderConfirmation,
      to: customer?.email,
      subject: `Order Confirmation #${orderNumber} - Junior Master BD`,
      html: emailHtml,
      replyTo: (await getDynamicStoreInfo()).email,
    };

    if (pdfAttachment) {
      emailOptions.attachments = [pdfAttachment];
    }

    return await mailer.sendEmail(emailOptions);
};

// Add this new function for sending order confirmation
exports.sendOrderConfirmation = async (req, res) => {
  try {
    const {
      // Order main details
      orderNumber,
      customer,
      shippingAddress,
      orderItems,
      orderDate,
      totalAmount,
      discount,
      voucher_promo,
      tax,
      shippingCost,
      grandTotal,
      paidAmount,
      dueAmount,
      note,
      paymentMethod,
      status,
    } = req.body;

    // Validate required fields
    if (
      !orderNumber ||
      !customer?.email ||
      !orderItems ||
      orderItems.length === 0
    ) {
      return res.status(400).json({
        success: false,
        error: "Missing required order information",
        required: ["orderNumber", "customer.email", "orderItems"],
      });
    }

    // Calculate estimated delivery (5 days from order date)
    const estimatedDelivery = new Date(
      new Date(orderDate).getTime() + 5 * 24 * 60 * 60 * 1000,
    ).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    // Format products for PDF and email (ensure consistent structure with parentheses for variant)
    const formattedOrderItems = orderItems.map((item) => {
      const variant = item.productVariant || item.variant || null;
      let vDetails = null;
      if (variant) {
        const vAttrs = variant.attributes
          ? typeof variant.attributes === "string"
            ? JSON.parse(variant.attributes)
            : variant.attributes
          : null;
        if (vAttrs && typeof vAttrs === "object") {
          vDetails = Object.values(vAttrs).join(", ");
        } else {
          vDetails =
            variant.title ||
            variant.name ||
            variant.color ||
            variant.size ||
            null;
        }
      }
      if (!vDetails && item.variantType) {
        vDetails = item.variantType;
      }

      const rawName =
        item.product?.productName || item.productName || item.name || "Product";
      let displayName = rawName;
      if (vDetails && !rawName.includes(`(${vDetails})`)) {
        displayName = `${rawName} (${vDetails})`;
      }

      const finalSku = item.sku || variant?.sku || item.product?.sku || "N/A";

      return {
        ...item,
        product: {
          ...(item.product || {}),
          productName: displayName,
          sku: finalSku,
        },
        productName: displayName,
        sku: finalSku,
      };
    });

    const productsForPdf = formattedOrderItems.map((item) => ({
      name: item.productName,
      sku: item.sku,
      quantity: item.quantity,
      price: parseFloat(item.unitPrice || 0),
      lineTotal: parseFloat(item.lineTotal || 0),
    }));

    // Generate PDF receipt
    let pdfAttachment = null;
    try {
      console.log("Generating PDF for order:", orderNumber);
      const pdfBuffer = await PDFGenerator.generateOrderReceipt({
        orderNumber,
        customerName: customer?.fullName,
        customerEmail: customer?.email,
        customerPhone: customer?.phone,
        orderDate: new Date(orderDate).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        products: productsForPdf,
        subtotal: parseFloat(totalAmount || 0),
        discount: parseFloat(discount || 0),
        voucher_promo: parseFloat(voucher_promo || 0),
        tax: parseFloat(tax || 0),
        shippingCost: parseFloat(shippingCost || 0),
        grandTotal: parseFloat(grandTotal || 0),
        paidAmount: parseFloat(paidAmount || 0),
        dueAmount: parseFloat(dueAmount || 0),
        paymentMethod,
        shippingAddress: {
          recipientName: shippingAddress?.recipientName,
          phoneNumber: shippingAddress?.phoneNumber,
          address: shippingAddress?.address,
          city: shippingAddress?.city,
          upazila: shippingAddress?.upazila,
          district: shippingAddress?.district,
          postalCode: shippingAddress?.postalCode,
          country: shippingAddress?.country || "Bangladesh",
        },
        note,
      });

      pdfAttachment = {
        filename: `Junior_Master_BD_Order_${orderNumber}.pdf`,
        content: pdfBuffer.toString("base64"),
        contentType: "application/pdf",
      };
      console.log("PDF generated successfully");
    } catch (pdfError) {
      console.error("Error generating PDF:", pdfError);
      // Continue without PDF if PDF generation fails
    }

    // Render email HTML with the correct field names
    const emailHtml = await render(
      emailTemplates.orderConfirmation({
        orderNumber,
        customer,
        shippingAddress,
        orderItems: formattedOrderItems,
        orderDate,
        totalAmount: parseFloat(totalAmount || 0),
        discount: parseFloat(discount || 0),
        voucher_promo: parseFloat(voucher_promo || 0),
        tax: parseFloat(tax || 0),
        shippingCost: parseFloat(shippingCost || 0),
        grandTotal: parseFloat(grandTotal || 0),
        paidAmount: parseFloat(paidAmount || 0),
        dueAmount: parseFloat(dueAmount || 0),
        note,
        paymentMethod,
        status,
        estimatedDelivery,
      }),
    );

      // Send email
      const storeInfo = await getDynamicStoreInfo();
      const emailOptions = {
        from: fromAddresses.orderConfirmation,
        to: customer?.email,
        subject: `Order Confirmation #${orderNumber} - ${storeInfo.siteTitle}`,
        html: emailHtml,
        replyTo: storeInfo.email,
      };

      // Add PDF attachment if generated
      if (pdfAttachment) {
        emailOptions.attachments = [pdfAttachment];
      }

      const data = await mailer.sendEmail(emailOptions);

    return res.status(200).json({
      success: true,
      message: "Order confirmation email sent successfully",
      orderNumber,
      emailId: data?.id,
      pdfAttached: !!pdfAttachment,
    });
  } catch (error) {
    console.error("Error sending order confirmation:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to send order confirmation email",
      details: error.message,
    });
  }
};

// Direct internal send email function
exports.sendEmailDirect = async ({
  type,
  email,
  password,
  isPasswordReset,
  origin,
}) => {
  if (!email || !type) {
    throw new Error("Email and type are required");
  }

  switch (type) {
    case "verification": {
      if (!process.env.BREVO_API_KEY) {
        throw new Error("BREVO_API_KEY is not configured");
      }

      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const emailHtml = await render(
        emailTemplates.verification({
          otp: otp,
          isPasswordReset: !!isPasswordReset,
        }),
      );

      return await mailer.sendEmail({
        from: fromAddresses.verification,
        to: email,
        subject: isPasswordReset
          ? "Reset your password - Junior Master BD"
          : "Verify your email - Junior Master BD",
        html: emailHtml,
      });
    }

    case "welcome": {
      const dashboardUrl = origin
        ? `${origin}/my-account`
        : "https://juniormasterbd.com/my-account";
      const welcomeEmailHtml = await render(
        emailTemplates.welcome({
          userEmail: email,
          dashboardUrl,
        }),
      );

      return await mailer.sendEmail({
        from: fromAddresses.welcome,
        to: email,
        subject: "Welcome to Junior Master BD!",
        html: welcomeEmailHtml,
      });
    }

    case "password-reset-confirmation": {
      const loginUrl = origin
        ? `${origin}/login`
        : "https://juniormasterbd.com/login";
      const resetEmailHtml = await render(
        emailTemplates.passwordResetConfirmation({
          userEmail: email,
          loginUrl,
        }),
      );

      return await mailer.sendEmail({
        from: fromAddresses.passwordResetConfirmation,
        to: email,
        subject: "Your password has been reset - Junior Master BD",
        html: resetEmailHtml,
      });
    }

    default:
      throw new Error("Invalid email type");
  }
};

// Update your existing sendEmail function
exports.sendEmail = async (req, res) => {
  try {
    const { type, email, password, isPasswordReset, origin } = req.body;

    if (!email || !type) {
      return res.status(400).json({
        success: false,
        error: "Email and type are required",
      });
    }

    if (type === "order-confirmation") {
      return await exports.sendOrderConfirmation(req, res);
    }

    await exports.sendEmailDirect({
      type,
      email,
      password,
      isPasswordReset,
      origin: origin || req.headers.origin,
    });

    return res.status(200).json({
      success: true,
      message: "Email sent successfully",
    });
  } catch (error) {
    console.error("sendEmail API error:", error);
    let statusCode = 500;
    if (
      error.message.includes("template") ||
      error.message.includes("configuration")
    ) {
      statusCode = 503;
    }

    return res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to send email",
    });
  }
};

exports.sendBulkEmail = async (req, res) => {
  try {
    const { emails, subject, html } = req.body;

    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Valid emails array is required",
      });
    }

    const results = await Promise.allSettled(
      emails.map((email) =>
        mailer.sendEmail({
          from: fromAddresses.bulk,
          to: email,
          subject: subject || "Notification from Junior Master BD",
          html: html || "<p>You have a new notification</p>",
        }),
      ),
    );

    const successful = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    return res.status(200).json({
      success: true,
      message: `Sent ${successful} emails, ${failed} failed`,
      results: {
        successful,
        failed,
        total: emails.length,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Failed to send bulk emails",
    });
  }
};

exports.getEmailStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: "Email ID is required",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email status endpoint",
      id,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
};

// Export helpers for authController
exports.mailer = mailer;
exports.fromAddresses = fromAddresses;
exports.emailTemplates = emailTemplates;
exports.getDynamicStoreInfo = getDynamicStoreInfo;
