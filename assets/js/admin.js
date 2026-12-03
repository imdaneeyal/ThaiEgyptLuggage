
const totalCount = document.getElementById("totalCount");
const pendingCount = document.getElementById("pendingCount");
const message = document.getElementById("message");
const listingContainer = document.getElementById("listingContainer");
const reportMessage = document.getElementById("reportMessage");
const reportContainer = document.getElementById("reportContainer");
const approvedMessage = document.getElementById("approvedMessage");
const approvedContainer = document.getElementById("approvedContainer");
const reasonLabels = {
  "scam": "สงสัยว่าเป็นการหลอกลวง",
  "suspicious": "น่าสงสัย / พฤติกรรมไม่ปกติ",
  "incorrect_information": "ข้อมูลไม่ถูกต้อง",
  "expired": "ประกาศหมดอายุหรือไม่ว่างแล้ว",
  "other": "อื่น ๆ"
};
const posterLabels = {
  "traveler": "ผู้เดินทางเอง",
  "agent": "ผ่านตัวแทน"
};

function formatPriceText(item) {
  const currency = item.currency || "";
  const parts = [];

  if (item.price_per_kg != null) {
    parts.push(
      Number(item.price_per_kg).toLocaleString("en-US") +
      " " + currency + " / กก."
    );
  }

  if (item.price_per_bag != null) {
    parts.push(
      Number(item.price_per_bag).toLocaleString("en-US") +
      " " + currency + " / ใบ"
    );
  }

  return parts.length ? parts.join(" หรือ ") : "-";
}

// สร้างบรรทัดลิงก์ ปลอดภัย: รับเฉพาะ https:// หรือ http://
function makeLinkLine(label, url) {
  const p = document.createElement("p");
  p.append(label + ": ");

  if (url && /^https?:\/\//i.test(url)) {
    const a = document.createElement("a");
    a.href = url;
    a.textContent = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    p.appendChild(a);
  } else {
    p.append(url || "-");
  }

  return p;
}

// สร้างบรรทัดข้อมูลประกาศครบทุกฟิลด์ (ใช้ร่วมกันหลายแผง)
function buildListingDetails(item) {
  const lines = [];

  function add(text, className) {
    const p = document.createElement("p");
    p.textContent = text;
    if (className) p.className = className;
    lines.push(p);
  }

  add(`เส้นทาง: ${item.direction || "-"} | ${item.origin || "-"} → ${item.destination || "-"}`);
  add(`วันเดินทาง: ${item.travel_date || "-"}`);
  add(`พื้นที่: ${item.capacity_kg ?? "-"} กก.`);
  add(`ราคา: ${formatPriceText(item)}`);
  add(`ประเภทผู้โพสต์: ${posterLabels[item.poster_type] || "ไม่ระบุ"}`);
  add(`จุดฝากของ: ${item.dropoff_point || "-"}`);
  add(`จุดรับของ: ${item.pickup_point || "-"}`);
  add(`รายละเอียด: ${item.description || "-"}`);
  add(`วันสุดท้ายของการรับฝาก: ${item.expires_at || "ไม่ระบุ"}`);
  lines.push(makeLinkLine("ช่องทางติดต่อ", item.contact_url));
  lines.push(makeLinkLine("ลิงก์ต้นทาง (source_url)", item.source_url));
  add(
    `ที่มา: ${item.source_type || "-"} | สถานะ: ${item.status || "-"} | ` +
    `หมวด: ${item.category || "-"} | วิธีติดต่อ: ${item.contact_method || "-"}`,
    "report-meta"
  );

  return lines;
}

// ห่อรายละเอียดทั้งหมดไว้ในกล่องพับ/ขยาย
function buildCollapsibleDetails(item) {
  const box = document.createElement("details");
  box.style.margin = "8px 0";

  const summary = document.createElement("summary");
  summary.textContent = "ดูรายละเอียดทั้งหมด";
  summary.style.cursor = "pointer";
  summary.style.fontWeight = "bold";
  summary.style.color = "#1d3557";

  box.appendChild(summary);
  buildListingDetails(item).forEach(line => box.appendChild(line));

  return box;
}

// ตรวจสอบสิทธิ์ Admin
async function verifyAdmin() {
  const { data: { user }, error } =
    await supabaseClient.auth.getUser();

  if (error || !user) {
    window.location.href = "index.html";
    return false;
  }

  const { data: profile, error: profileError } =
    await supabaseClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

  if (profileError || profile?.role !== "admin") {
    await supabaseClient.auth.signOut();
    window.location.href = "index.html";
    return false;
  }

  return true;
}

const THAI_PLACES = [
  "กรุงเทพฯ","กระบี่","กาญจนบุรี","กาฬสินธุ์","กำแพงเพชร","ขอนแก่น","จันทบุรี","ฉะเชิงเทรา","ชลบุรี","ชัยนาท","ชัยภูมิ",
  "ชุมพร","เชียงราย","เชียงใหม่","ตรัง","ตราด","ตาก","นครนายก","นครปฐม","นครพนม","นครราชสีมา","นครศรีธรรมราช","นครสวรรค์",
  "นนทบุรี","นราธิวาส","น่าน","บึงกาฬ","บุรีรัมย์","ปทุมธานี","ประจวบคีรีขันธ์","ปราจีนบุรี","ปัตตานี","พระนครศรีอยุธยา",
  "พะเยา","พังงา","พัทลุง","พิจิตร","พิษณุโลก","เพชรบุรี","เพชรบูรณ์","แพร่","ภูเก็ต","มหาสารคาม","มุกดาหาร","แม่ฮ่องสอน",
  "ยโสธร","ยะลา","ร้อยเอ็ด","ระนอง","ระยอง","ราชบุรี","ลพบุรี","ลำปาง","ลำพูน","เลย","ศรีสะเกษ","สกลนคร","สงขลา","สตูล",
  "สมุทรปราการ","สมุทรสงคราม","สมุทรสาคร","สระแก้ว","สระบุรี","สิงห์บุรี","สุโขทัย","สุพรรณบุรี","สุราษฎร์ธานี","สุรินทร์",
  "หนองคาย","หนองบัวลำภู","อ่างทอง","อำนาจเจริญ","อุดรธานี","อุตรดิตถ์","อุทัยธานี","อุบลราชธานี"
];
const EGYPT_PLACES = [
  "الدراسة","البعوث","مدينة نصر","الحي العاشر","الحي السابع","الحي الثامن","باب الشعرية","وسط البلد","مصر الجديدة",
  "المعادي","القاهرة الجديدة","الجيزة","6 أكتوبر","القليوبية","الشرقية","الإسكندرية"
];
const OTHER_PLACE = "__other__";

// สร้าง dropdown เลือกสถานที่ แบ่งกลุ่ม ไทย / อียิปต์ + ช่องพิมพ์เอง
// คืน { wrap, getValue } ให้ buildEditForm ใช้อ่านค่าตอนบันทึก
function buildPlacePicker(label, current, inputStyle) {
  const wrap = document.createElement("label");
  wrap.style.display = "block";
  wrap.append(label);

  const sel = document.createElement("select");
  sel.style.cssText += inputStyle;

  const empty = document.createElement("option");
  empty.value = "";
  empty.textContent = "ไม่ระบุ";
  sel.appendChild(empty);

  [["🇹🇭 ไทย", THAI_PLACES], ["🇪🇬 อียิปต์", EGYPT_PLACES]].forEach(([groupLabel, list]) => {
    const group = document.createElement("optgroup");
    group.label = groupLabel;
    list.forEach(place => {
      const o = document.createElement("option");
      o.value = place;
      o.textContent = place;
      group.appendChild(o);
    });
    sel.appendChild(group);
  });

  const other = document.createElement("option");
  other.value = OTHER_PLACE;
  other.textContent = "อื่น ๆ (พิมพ์เอง)";
  sel.appendChild(other);

  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 150;
  input.placeholder = "พิมพ์ชื่อสถานที่";
  input.style.cssText += inputStyle;
  input.hidden = true;

  const known = [...THAI_PLACES, ...EGYPT_PLACES];
  if (current && known.includes(current)) {
    sel.value = current;
  } else if (current) {
    sel.value = OTHER_PLACE;
    input.value = current;
    input.hidden = false;
  }

  sel.addEventListener("change", () => {
    input.hidden = sel.value !== OTHER_PLACE;
  });

  wrap.append(sel, input);

  return {
    wrap,
    getValue: () => {
      if (sel.value === OTHER_PLACE) return input.value.trim() || null;
      return sel.value || null;
    }
  };
}

// สร้างฟอร์มแก้ไขประกาศทุกฟิลด์ (ใช้ในแผงรออนุมัติ)
function buildEditForm(item, status, onSaved) {
  const box = document.createElement("div");
  box.hidden = true;
  box.style.cssText =
    "margin-top:12px;padding:12px;border:1px solid #d8dce5;border-radius:8px;background:#f8f9fc;";

  const inputStyle =
    "width:100%;padding:8px;border:1px solid #d8dce5;border-radius:6px;" +
    "font-family:inherit;font-size:14px;margin:4px 0 10px;";

  const fields = {};

  function addField(key, label, type, value) {
    const wrap = document.createElement("label");
    wrap.style.display = "block";
    wrap.append(label);

    let input;
    if (type === "textarea") {
      input = document.createElement("textarea");
      input.style.minHeight = "80px";
    } else if (type === "direction") {
      input = document.createElement("select");
      [["TH_TO_EG", "TH_TO_EG (ไทย → อียิปต์)"],
       ["EG_TO_TH", "EG_TO_TH (อียิปต์ → ไทย)"]].forEach(([v, t]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = t;
        input.appendChild(o);
      });
    } else if (type === "poster") {
      input = document.createElement("select");
            [["", "ไม่ระบุ"], ["traveler", "ผู้เดินทางเอง"], ["agent", "ผ่านตัวแทน"]].forEach(([v, t]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = t;
        input.appendChild(o);
      });
    } else {
      input = document.createElement("input");
      input.type = type;
      if (type === "number") input.step = "any";
    }

    input.style.cssText += inputStyle;
    input.value = value ?? "";
    wrap.appendChild(input);
    box.appendChild(wrap);
    fields[key] = input;
  }

  addField("title", "หัวข้อ", "text", item.title);
  addField("direction", "เส้นทาง", "direction", item.direction);
  addField("origin", "ต้นทาง", "text", item.origin);
  addField("destination", "ปลายทาง", "text", item.destination);
  addField("travel_date", "วันเดินทาง", "date", item.travel_date);
  addField("capacity_kg", "พื้นที่ (กก.)", "number", item.capacity_kg);
  addField("price_per_kg", "ราคาต่อกก.", "number", item.price_per_kg);
  addField("price_per_bag", "ราคาต่อใบ", "number", item.price_per_bag);
  addField("poster_type", "ประเภทผู้โพสต์", "poster", item.poster_type);
    const dropoffPicker = buildPlacePicker("จุดฝากของ", item.dropoff_point, inputStyle);
  box.appendChild(dropoffPicker.wrap);
  const pickupPicker = buildPlacePicker("จุดรับของ", item.pickup_point, inputStyle);
  box.appendChild(pickupPicker.wrap);
  addField("description", "รายละเอียด", "textarea", item.description);
  addField("expires_at", "วันสุดท้ายของการรับฝาก", "date", item.expires_at);
  addField("contact_url", "ช่องทางติดต่อ", "text", item.contact_url);
  addField("source_url", "ลิงก์ต้นทาง", "text", item.source_url);

  const actions = document.createElement("div");
  actions.className = "actions";

  const saveButton = document.createElement("button");
  saveButton.className = "approve";
  saveButton.textContent = "บันทึกการแก้ไข";
  saveButton.addEventListener("click", async () => {
    const text = k => {
      const v = fields[k].value.trim();
      return v === "" ? null : v;
    };
    const num = k => {
      const v = fields[k].value.trim();
      return v === "" ? null : Number(v);
    };

    const updates = {
      title: text("title"),
      direction: fields.direction.value,
      origin: text("origin"),
      destination: text("destination"),
      travel_date: text("travel_date"),
      capacity_kg: num("capacity_kg"),
      price_per_kg: num("price_per_kg"),
      price_per_bag: num("price_per_bag"),
      poster_type: text("poster_type"),
      dropoff_point: dropoffPicker.getValue(),
      pickup_point: pickupPicker.getValue(),
      description: text("description"),
      expires_at: text("expires_at"),
      contact_url: text("contact_url"),
      source_url: text("source_url")
    };

    if (updates.capacity_kg !== null && !(updates.capacity_kg > 0)) {
      alert("น้ำหนักต้องมากกว่า 0 (หรือเว้นว่าง)");
      return;
    }
    if (updates.price_per_kg !== null && !(updates.price_per_kg >= 0)) {
      alert("ราคาต่อกก.ไม่ถูกต้อง");
      return;
    }
    if (updates.price_per_bag !== null && !(updates.price_per_bag >= 0)) {
      alert("ราคาต่อใบไม่ถูกต้อง");
      return;
    }

    saveButton.disabled = true;

    const { error } = await supabaseClient
      .from("listings")
      .update(updates)
            .eq("id", item.id)
      .eq("status", status);

    saveButton.disabled = false;

    if (error) {
      console.error("edit pending listing error:", error);
      alert("บันทึกไม่สำเร็จ: " + error.message);
      return;
    }

        alert("บันทึกการแก้ไขเรียบร้อย");
    onSaved();
  });

  const cancelButton = document.createElement("button");
  cancelButton.className = "dismiss";
  cancelButton.textContent = "ยกเลิก";
  cancelButton.addEventListener("click", () => {
    box.hidden = true;
  });

  actions.append(saveButton, cancelButton);
  box.appendChild(actions);

  return box;
}

// โหลดข้อมูลประกาศ
async function loadListings() {
  message.textContent = "กำลังโหลดข้อมูล...";

  const { data, error } = await supabaseClient
    .from("listings")
        .select("*")
    .order("travel_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    message.textContent = "โหลดข้อมูลไม่สำเร็จ: " + error.message;
    return;
  }

  const listings = data || [];
  const pending = listings.filter(item => item.status === "pending");

  totalCount.textContent = listings.length;
  pendingCount.textContent = pending.length;

  if (pending.length === 0) {
    message.textContent = "ไม่มีประกาศที่รออนุมัติ";
    listingContainer.innerHTML = "";
    return;
  }

  message.textContent = `พบประกาศรออนุมัติ ${pending.length} รายการ`;

  listingContainer.innerHTML = "";

  pending.forEach(item => {
    const card = document.createElement("div");
    card.className = "listing";

    const title = document.createElement("h4");
    title.textContent = item.title || "ไม่มีหัวข้อ";

    const details = document.createElement("p");
    details.textContent =
      `เส้นทาง: ${item.direction || "-"} | ${item.origin || "-"} → ${item.destination || "-"}`;

    const date = document.createElement("p");
    date.textContent = `วันเดินทาง: ${item.travel_date || "-"}`;

        const capacity = document.createElement("p");
    capacity.textContent = `พื้นที่: ${item.capacity_kg ?? "-"} กก.`;

    const price = document.createElement("p");
    price.textContent = `ราคา: ${formatPriceText(item)}`;

    const poster = document.createElement("p");
    poster.textContent =
      `ประเภทผู้โพสต์: ${posterLabels[item.poster_type] || "ไม่ระบุ"}`;

    const description = document.createElement("p");
    description.textContent = `รายละเอียด: ${item.description || "-"}`;

        const dropoff = document.createElement("p");
    dropoff.textContent = `จุดฝากของ: ${item.dropoff_point || "-"}`;

    const pickup = document.createElement("p");
    pickup.textContent = `จุดรับของ: ${item.pickup_point || "-"}`;

    const expires = document.createElement("p");
        expires.textContent = `วันสุดท้ายของการรับฝาก: ${item.expires_at || "ไม่ระบุ"}`;

    const contact = makeLinkLine("ช่องทางติดต่อ", item.contact_url);
    const source = makeLinkLine("ลิงก์ต้นทาง (source_url)", item.source_url);

    const meta = document.createElement("p");
    meta.className = "report-meta";
    meta.textContent =
      `ที่มา: ${item.source_type || "-"} | สถานะ: ${item.status || "-"} | ` +
      `หมวด: ${item.category || "-"} | วิธีติดต่อ: ${item.contact_method || "-"}`;

    const actions = document.createElement("div");
    actions.className = "actions";

    const approveButton = document.createElement("button");
    approveButton.className = "approve";
    approveButton.textContent = "อนุมัติ";
    approveButton.addEventListener("click", () => updateStatus(item.id, "approved"));

    const rejectButton = document.createElement("button");
    rejectButton.className = "reject";
    rejectButton.textContent = "ปฏิเสธ";
    rejectButton.addEventListener("click", () => updateStatus(item.id, "rejected"));

            const editForm = buildEditForm(item, "pending", loadListings);

    const editPendingButton = document.createElement("button");
    editPendingButton.className = "dismiss";
    editPendingButton.textContent = "แก้ไข";
    editPendingButton.addEventListener("click", () => {
      editForm.hidden = !editForm.hidden;
    });

    actions.append(approveButton, rejectButton, editPendingButton);
            card.append(

      title,
      details,
      date,
      capacity,
      price,
      poster,
      dropoff,
      pickup,
      description,
      expires,
      contact,
      source,
            meta,
      actions,
      editForm
    );
    listingContainer.appendChild(card);
  });
}

// โหลดรายงานที่รอตรวจสอบ
async function loadReports() {
  reportMessage.textContent = "กำลังโหลดข้อมูล...";

  const { data: reports, error } = await supabaseClient
    .from("reports")
    .select("id, listing_id, reason, details, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("load reports error:", error);
    reportMessage.textContent = "โหลดรายงานไม่สำเร็จ: " + error.message;
    return;
  }

  reportContainer.innerHTML = "";

  if (!reports || reports.length === 0) {
    reportMessage.textContent = "ไม่มีรายงานที่รอตรวจสอบ";
    return;
  }

  reportMessage.textContent =
    `พบรายงานรอตรวจสอบ ${reports.length} รายการ`;

  // ดึงชื่อประกาศที่ถูกรายงานในครั้งเดียว
  const listingIds = [...new Set(reports.map(r => r.listing_id))];

  const { data: reportedListings } = await supabaseClient
    .from("listings")
        .select("*")
    .in("id", listingIds);

  const listingMap = {};
  (reportedListings || []).forEach(l => { listingMap[l.id] = l; });

  reports.forEach(report => {
    const listing = listingMap[report.listing_id];

    const card = document.createElement("div");
    card.className = "listing";

    const title = document.createElement("h4");
    title.textContent =
      "ประกาศ: " + (listing ? listing.title : "(ไม่พบประกาศ)");

    const reason = document.createElement("p");
    reason.textContent =
      "เหตุผล: " + (reasonLabels[report.reason] || report.reason);

    const details = document.createElement("p");
    details.textContent =
      "รายละเอียด: " + (report.details || "-");

    const meta = document.createElement("p");
    meta.className = "report-meta";
    meta.textContent =
      "รายงานเมื่อ: " +
      new Date(report.created_at).toLocaleString("th-TH") +
      (listing ? " | สถานะประกาศ: " + listing.status : "");

    const link = document.createElement("p");
    const anchor = document.createElement("a");
    anchor.href =
      "../listing-detail.html?id=" + encodeURIComponent(report.listing_id);
    anchor.textContent = "เปิดดูประกาศที่ถูกรายงาน";
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    link.appendChild(anchor);

        const actions = document.createElement("div");
    actions.className = "actions";

    const reviewedButton = document.createElement("button");
    reviewedButton.className = "approve";
    reviewedButton.textContent = "ตรวจแล้ว";
    reviewedButton.addEventListener("click", () =>
      updateReportStatus(report.id, "reviewed")
    );

    const dismissButton = document.createElement("button");
    dismissButton.className = "dismiss";
    dismissButton.textContent = "ไม่ดำเนินการ";
    dismissButton.addEventListener("click", () =>
      updateReportStatus(report.id, "dismissed")
    );

        actions.append(reviewedButton, dismissButton);

    if (listing && listing.status === "approved") {
      const takeDownButton = document.createElement("button");
      takeDownButton.className = "reject";
      takeDownButton.textContent = "ถอดประกาศ";
      takeDownButton.addEventListener("click", () =>
        takeDownListing(report.listing_id)
      );
      actions.appendChild(takeDownButton);
    }

            const listingInfo = listing ? [buildCollapsibleDetails(listing)] : [];
    card.append(title, reason, details, meta, ...listingInfo, link, actions);
    reportContainer.appendChild(card);
  });
}

// โหลดประกาศที่อนุมัติแล้ว
async function loadApprovedListings() {
  approvedMessage.textContent = "กำลังโหลดข้อมูล...";

  const { data, error } = await supabaseClient
    .from("listings")
            .select("*")
        .eq("status", "approved")
        .gte("travel_date", new Date().toISOString().slice(0, 10))
    .order("travel_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("load approved error:", error);
    approvedMessage.textContent = "โหลดข้อมูลไม่สำเร็จ: " + error.message;
    return;
  }

  approvedContainer.innerHTML = "";

  if (!data || data.length === 0) {
    approvedMessage.textContent = "ไม่มีประกาศที่อนุมัติแล้ว";
    return;
  }

  approvedMessage.textContent = `ประกาศที่อนุมัติแล้ว ${data.length} รายการ`;

  data.forEach(item => {
    const card = document.createElement("div");
    card.className = "listing";

    const title = document.createElement("h4");
    title.textContent = item.title || "ไม่มีหัวข้อ";

    const route = document.createElement("p");
    route.textContent =
      `เส้นทาง: ${item.origin || "-"} → ${item.destination || "-"}`;

    const date = document.createElement("p");
    date.textContent = `วันเดินทาง: ${item.travel_date || "-"}`;

        const stock = document.createElement("p");
    stock.textContent =
      `น้ำหนัก: ${item.capacity_kg ?? "-"} กก. | ราคา: ${item.price_per_kg ?? "-"}`;

    const link = document.createElement("p");
    const anchor = document.createElement("a");
    anchor.href = "../listing-detail.html?id=" + encodeURIComponent(item.id);
    anchor.textContent = "เปิดดูประกาศ";
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    link.appendChild(anchor);

    const actions = document.createElement("div");
    actions.className = "actions";

    const takeDownButton = document.createElement("button");
    takeDownButton.className = "reject";
    takeDownButton.textContent = "ถอดประกาศ";
    takeDownButton.addEventListener("click", () => takeDownListing(item.id));

        const fullButton = document.createElement("button");
    fullButton.className = "approve";
    fullButton.textContent = "เต็มแล้ว / ปิดประกาศ";
    fullButton.addEventListener("click", () =>
      takeDownListing(
        item.id,
        "ยืนยันว่าประกาศนี้เต็มแล้วหรือไม่? ประกาศจะหายจากหน้าสาธารณะ",
        "ปิดประกาศเรียบร้อย"
      )
    );

            const editForm = buildEditForm(item, "approved", loadApprovedListings);

    const editButton = document.createElement("button");
    editButton.className = "dismiss";
    editButton.textContent = "แก้ไข";
    editButton.addEventListener("click", () => {
      editForm.hidden = !editForm.hidden;
    });

        actions.append(editButton, fullButton, takeDownButton);
            card.append(title, route, date, stock, buildCollapsibleDetails(item), link, actions, editForm);
    approvedContainer.appendChild(card);
  });
}

// แก้ราคา / น้ำหนักของประกาศ
async function editListing(item) {
  const priceInput = prompt(
    "ราคาต่อหน่วยใหม่ (เว้นว่างไว้ = ไม่เปลี่ยน)",
    item.price_per_kg ?? ""
  );
  if (priceInput === null) return;

  const capacityInput = prompt(
    "น้ำหนักที่เหลือ (กก.) (เว้นว่างไว้ = ไม่เปลี่ยน)",
    item.capacity_kg ?? ""
  );
  if (capacityInput === null) return;

  const updates = {};

  if (priceInput.trim() !== "") {
    const price = Number(priceInput);
    if (!Number.isFinite(price) || price < 0) {
      alert("ราคาไม่ถูกต้อง");
      return;
    }
    updates.price_per_kg = price;
  }

  if (capacityInput.trim() !== "") {
    const capacity = Number(capacityInput);
    if (!Number.isFinite(capacity) || capacity <= 0) {
      alert("น้ำหนักต้องมากกว่า 0 (ถ้าเต็มแล้ว ให้ใช้ปุ่ม เต็มแล้ว / ปิดประกาศ)");
      return;
    }
    updates.capacity_kg = capacity;
  }

  if (Object.keys(updates).length === 0) {
    return;
  }

  const { error } = await supabaseClient
    .from("listings")
    .update(updates)
    .eq("id", item.id);

  if (error) {
    console.error("edit listing error:", error);
    alert("แก้ไขไม่สำเร็จ: " + error.message);
    return;
  }

  alert("แก้ไขเรียบร้อย");
  loadApprovedListings();
}

// แก้รายละเอียดเพิ่มเติมของประกาศ
async function saveDescription(listingId, text, button) {
  const value = text.trim();

  button.disabled = true;

  const { error } = await supabaseClient
    .from("listings")
    .update({ description: value === "" ? null : value })
    .eq("id", listingId);

  button.disabled = false;

  if (error) {
    console.error("save description error:", error);
    alert("บันทึกไม่สำเร็จ: " + error.message);
    return;
  }

  alert("แก้รายละเอียดเรียบร้อย");
  loadApprovedListings();
}

// ถอดประกาศที่ถูกรายงานออกจากหน้าสาธารณะ
async function takeDownListing(listingId, confirmText, successText) {
  if (!confirm(confirmText || "ยืนยันการถอดประกาศนี้ออกจากหน้าสาธารณะหรือไม่?")) {
    return;
  }

  const { data: { user } } = await supabaseClient.auth.getUser();

  const { error } = await supabaseClient
    .from("listings")
    .update({
      status: "closed",
      reviewer_id: user.id,
      reviewed_at: new Date().toISOString()
    })
    .eq("id", listingId);

  if (error) {
    console.error("take down error:", error);
    alert("ถอดประกาศไม่สำเร็จ: " + error.message);
    return;
  }

      alert(successText || "ถอดประกาศเรียบร้อย");
  loadListings();
  loadReports();
  loadApprovedListings();
}

// เปลี่ยนสถานะรายงาน
async function updateReportStatus(id, status) {
  const action = status === "reviewed" ? "ตรวจแล้ว" : "ไม่ดำเนินการ";

  if (!confirm(`ยืนยันการทำเครื่องหมายรายงานนี้เป็น "${action}" หรือไม่?`)) {
    return;
  }

  const { data: { user } } = await supabaseClient.auth.getUser();

  const { error } = await supabaseClient
    .from("reports")
    .update({
      status,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString()
    })
    .eq("id", id)
    .eq("status", "pending");

  if (error) {
    console.error("update report error:", error);
    alert("ดำเนินการไม่สำเร็จ: " + error.message);
    return;
  }

  loadReports();
}

// เปลี่ยนสถานะประกาศ
async function updateStatus(id, status) {
  const action = status === "approved" ? "อนุมัติ" : "ปฏิเสธ";

  if (!confirm(`ยืนยันการ${action}ประกาศนี้หรือไม่?`)) {
    return;
  }

  const { data: { user } } = await supabaseClient.auth.getUser();

  const { error } = await supabaseClient
    .from("listings")
    .update({
      status,
      reviewer_id: user.id,
      reviewed_at: new Date().toISOString()
    })
    .eq("id", id)
    .eq("status", "pending");

  if (error) {
    alert("ดำเนินการไม่สำเร็จ: " + error.message);
    return;
  }

  alert(`ดำเนินการ${action}เรียบร้อย`);
  loadListings();
}

// ออกจากระบบ
document.getElementById("logoutButton").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  window.location.href = "index.html";
});

// เริ่มทำงาน
(async function () {
  const isAdmin = await verifyAdmin();

    if (isAdmin) {
        await loadListings();
    await loadReports();
    await loadApprovedListings();
  }
})();
