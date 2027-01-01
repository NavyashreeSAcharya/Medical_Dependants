sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (Controller, JSONModel, Fragment, MessageToast, MessageBox, Filter, FilterOperator) => {
    "use strict";

    const DEFAULT_EMAIL = "SHIVASHANKAR@MRPL.CO.IN";
    const ROLE_FLAG = "HR";

    return Controller.extend("dependants.employeedependants.controller.Dependants", {

        onInit() {
            this.sLoggedInPernr = "";
            const bIsHr = ROLE_FLAG.toUpperCase() === "HR";
            const oView = this.getView();

            oView.setModel(new JSONModel({ DependantsUser: true, DependantsHR: bIsHr }), "user");

            const oDepModel = new JSONModel({ dependants: [], hrSelectedEmployee: {} });
            oView.setModel(oDepModel, "dependants");

            this.loadEmployeeDetails(DEFAULT_EMAIL);
            this.loadDependants(DEFAULT_EMAIL);

            if (bIsHr && !this.pHrEmpVHDialog) {
                this.pHrEmpVHDialog = Fragment.load({
                    id: oView.getId(),
                    name: "dependants.employeedependants.view.fragments.EmployeeValueHelp",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
        },

        _sameDependant(a, b) {
            return ["Pernr", "usrId", "DEPNAME", "RELATIONTYPE", "DOB"].every(
                (k) => String(a[k] || "").trim() === String(b[k] || "").trim()
            );
        },

        _syncDependants(oDepModel, sPath, aRows, oMatch, bAdd) {
            oDepModel.setProperty(sPath, aRows);
            oDepModel.setProperty("/dependants", aRows);

            const sOther = sPath === "/hrDependants" ? "/myDependants" : "/hrDependants";
            const aOther = (oDepModel.getProperty(sOther) || []).slice();
            if (!oMatch) {
                return;
            }
            if (bAdd) {
                aOther.push(oMatch);
            } else {
                const iIdx = aOther.findIndex((r) => this._sameDependant(r, oMatch));
                if (iIdx > -1) {
                    aOther.splice(iIdx, 1);
                }
            }
            oDepModel.setProperty(sOther, aOther);
        },

        resetHRSelection() {
            const oModel = this.getView().getModel("dependants");
            if (!oModel) {
                return;
            }
            oModel.setProperty("/hrSearchText", "");
            oModel.setProperty("/hrSelectedEmployee", { Pernr: "", ename: "", designation: "", department: "", email: "" });
            oModel.setProperty("/hrDependants", []);
            oModel.setProperty("/dependants", []);
        },

        loadEmployeeDetails(sEmail) {
            const oModel = this.getOwnerComponent().getModel();
            const oDepModel = this.getView().getModel("dependants");
            if (!oModel || !oDepModel) {
                return;
            }

            oModel.read("/ZHR_EMPDETAILSSet", {
                filters: [new Filter("USRID_LONG", FilterOperator.EQ, sEmail)],
                success: (oData) => {
                    const oEmp = oData?.results?.[0];
                    if (!oEmp) {
                        return;
                    }
                    this.sLoggedInPernr = String(oEmp.PERNR || oEmp.Pernr || "").trim();
                    oDepModel.setProperty("/empCode", this.sLoggedInPernr);
                    oDepModel.setProperty("/empName", String(oEmp.ENAME || oEmp.ename || "").trim());
                    oDepModel.setProperty("/email", String(oEmp.EMAIL || "").trim());
                    oDepModel.setProperty("/designation", String(oEmp.DESIGNATION || oEmp.Designation || "").trim());
                    oDepModel.setProperty("/department", String(oEmp.DPT_NAME || "").trim());
                },
                error: () => MessageBox.error("Failed to load employee details.")
            });
        },

        loadDependants(vInput, bIsHR) {
            const oModel = this.getOwnerComponent().getModel();
            const oDepModel = this.getView().getModel("dependants");
            if (!oModel || !oDepModel) {
                return;
            }

            const bObj = Boolean(vInput && typeof vInput === "object");
            const bHR = Boolean(bIsHR || bObj);
            if (bHR && !vInput) {
                return;
            }

            const sPath = bHR ? "/hrDependants" : "/myDependants";
            const sEmail = String((bObj ? vInput.email : vInput) || "").trim();
            if (bHR && !sEmail) {
                oDepModel.setProperty(sPath, []);
                oDepModel.setProperty("/dependants", []);
                MessageToast.show("Email is not available for the selected employee.");
                return;
            }

            oModel.read("/ZHR_GetMedSet", {
                filters: [new Filter("USRID_LONG", FilterOperator.EQ, sEmail)],
                success: (oData) => {
                    const aRows = oData?.results || [];
                    oDepModel.setProperty(sPath, aRows);
                    oDepModel.setProperty("/dependants", aRows);
                },
                error: (oErr) => {
                    if (bHR) {
                        console.error("HR dependants read failed:", oErr);
                        oDepModel.setProperty(sPath, []);
                        oDepModel.setProperty("/dependants", []);
                    }
                    MessageBox.error(bHR ? "Failed to load HR dependant records." : "Failed to load dependant records.");
                }
            });
        },

        openAddDependantDialog(sMode) {
            const oView = this.getView();
            const oDepModel = oView.getModel("dependants");
            const bHR = sMode === "hr";
            let sEmpId = "", sEmpName = "", sUsrId = DEFAULT_EMAIL;

            if (bHR) {
                const oHREmp = oDepModel?.getProperty("/hrSelectedEmployee") || {};
                sEmpId = String(oHREmp.Pernr || "").trim();
                sEmpName = String(oHREmp.ename || "").trim();
                sUsrId = String(oHREmp.email || "").trim().toUpperCase();
                if (!sEmpId && !sEmpName) {
                    MessageToast.show("Please search and select an employee first.");
                    return;
                }
            } else {
                sEmpId = String(this.sLoggedInPernr || oDepModel.getProperty("/empCode") || "").trim();
                sEmpName = String(oDepModel.getProperty("/empName") || "").trim();
            }

            oDepModel.setProperty("/dependant", {
                mode: bHR ? "hr" : "employee",
                employeeId: sEmpId,
                employeeName: sEmpName,
                usrId: sUsrId,
                dependantName: "",
                relationship: "Husband",
                dob: ""
            });

            if (!this.pAddDialog) {
                this.pAddDialog = Fragment.load({
                    id: oView.getId(),
                    name: "dependants.employeedependants.view.fragments.AddDependant",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
            this.pAddDialog.then(function (oDialog) {
                oDialog.open();
            });
        },

        onAddDependant() { this.openAddDependantDialog("employee"); },
        onAddDependantHR() { this.openAddDependantDialog("hr"); },

        onSaveDependant() {
            const oView = this.getView();
            const oDepModel = oView.getModel("dependants");
            if (!oDepModel) {
                return;
            }

            const oData = oDepModel.getProperty("/dependant") || {};
            const sName = String(oData.dependantName || "").trim().toUpperCase();
            const sRelation = String(oData.relationship || "").trim().toUpperCase();
            if (!sName || !sRelation) {
                MessageToast.show("Please enter the required fields.");
                return;
            }

            const bHR = oData.mode === "hr";
            const sFallbackPernr = !bHR ? (this.sLoggedInPernr || oDepModel.getProperty("/empCode") || "") : "";
            const sFallbackUsrId = !bHR ? DEFAULT_EMAIL : "";

            const oPayload = {
                Pernr: String(oData.employeeId || sFallbackPernr || "").trim(),
                ename: String(oData.employeeName || "").trim(),
                usrId: String(oData.usrId || sFallbackUsrId || "").trim(),
                DEPNAME: sName,
                RELATIONTYPE: sRelation,
                DOB: oData.dob || ""
            };

            const sPath = bHR ? "/hrDependants" : "/myDependants";
            const aRows = (oDepModel.getProperty(sPath) || []).slice();
            aRows.push(oPayload);

            const oHREmp = oDepModel.getProperty("/hrSelectedEmployee") || {};
            const sOtherPernr = String((bHR ? (this.sLoggedInPernr || oDepModel.getProperty("/empCode")) : oHREmp.Pernr) || "").trim();
            const sOtherEmail = String((bHR ? DEFAULT_EMAIL : oHREmp.email) || "").trim();
            const bMirrorsOther = Boolean(
                (sOtherPernr && oPayload.Pernr && sOtherPernr === oPayload.Pernr) ||
                (sOtherEmail && oPayload.usrId && sOtherEmail === oPayload.usrId)
            );

            this._syncDependants(oDepModel, sPath, aRows, bMirrorsOther ? oPayload : null, true);
            this.onCancelAddDialog();
            MessageToast.show("Dependant saved successfully.");
        },

        onDeleteDependant(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext("dependants");
            if (!oCtx) {
                return;
            }

            const aParts = oCtx.getPath().split("/");
            const iIndex = parseInt(aParts.pop(), 10);
            const sPath = aParts.join("/") || "/myDependants";
            const oDepModel = this.getView().getModel("dependants");
            const aRows = (oDepModel.getProperty(sPath) || []).slice();
            const oItem = aRows[iIndex];
            if (!oItem) {
                return;
            }

            MessageBox.confirm(`Delete dependant "${oItem.DEPNAME || ""}"?`, {
                title: "Confirm Delete",
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.CANCEL,
                onClose: (sAction) => {
                    if (sAction === MessageBox.Action.DELETE) {
                        aRows.splice(iIndex, 1);
                        this._syncDependants(oDepModel, sPath, aRows, oItem, false);
                        MessageToast.show("Dependant deleted.");
                    }
                }
            });
        },

        onCancelAddDialog() {
            this.pAddDialog?.then((oDlg) => oDlg?.isOpen() && oDlg.close());
        },

        onEmployeeValueHelp() {
            const oView = this.getView();
            const oDepModel = oView.getModel("dependants");
            const oEmpService = this.getOwnerComponent().getModel("employeeService");
            if (!oEmpService) {
                MessageBox.error("employeeService model is not configured.");
                return;
            }

            if (!this.pHrEmpVHDialog) {
                this.pHrEmpVHDialog = Fragment.load({
                    id: oView.getId(),
                    name: "dependants.employeedependants.view.fragments.EmployeeValueHelp",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
            this.pHrEmpVHDialog.then(function (oDialog) {
                var oBinding = oDialog.getBinding("items");
                if (oBinding) {
                    oBinding.filter([]);
                }
                oDialog.open("");
            });

            if ((oDepModel?.getProperty("/hrEmployeePool") || []).length > 0) {
                return;
            }
        },

        onEmployeeSearchChange() {
            const sSearch = String(this.getView().getModel("dependants")?.getProperty("/hrSearchText") || "").trim();
            if (!sSearch) {
                this.resetHRSelection();
            }
        },

        onValueHelpSearch(oEvent) {
            const sVal = String(oEvent.getParameter("value") || "").trim();
            const oBinding = oEvent.getSource().getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sVal) {
                oBinding.filter([]);
                return;
            }
            oBinding.filter([
                new Filter({
                    and: false,
                    filters: [
                        new Filter("Emp_Code", FilterOperator.Contains, sVal),
                        new Filter("Emp_name", FilterOperator.Contains, sVal),
                        new Filter("Emp_Desg", FilterOperator.Contains, sVal)
                    ]
                })
            ]);
        },

        onValueHelpConfirm(oEvent) {
            const oCtx = oEvent.getParameter("selectedItem")?.getBindingContext("employeeService");
            if (!oCtx) {
                return;
            }
            const oEmp = oCtx.getObject();
            const oSelectedEmp = {
                Pernr: String(oEmp.Emp_Code || "").trim(),
                ename: oEmp.Emp_name || "",
                designation: oEmp.Emp_Desg || "",
                department: String(oEmp.Department || "").trim(),
                email: String(oEmp.Emp_email || "").trim()
            };
            const oDepModel = this.getView().getModel("dependants");
            oDepModel.setProperty("/hrSelectedEmployee", oSelectedEmp);
            oDepModel.setProperty("/hrSearchText", `${oSelectedEmp.Pernr} - ${oSelectedEmp.ename}`);
            this.loadDependants(oSelectedEmp);
            oEvent.getSource().getBinding("items")?.filter([]);
        },

        onValueHelpCancel(oEvent) {
            oEvent.getSource().getBinding("items")?.filter([]);
        }
    });
});