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

    var DEFAULT_EMAIL = "SHIVASHANKAR@MRPL.CO.IN";
    var ROLE_FLAG = "HR";

    return Controller.extend("dependants.employeedependants.controller.Dependants", {

        onInit: function () {
            this.sLoggedInPernr = "";

            var oUserModel = new JSONModel({
                DependantsUser: false,
                DependantsHR: false
            });
            this.getView().setModel(oUserModel, "user");
            this.applyRoleFlags(oUserModel);

            var oDependantModel = new JSONModel({
                dependants: [],
                myDependants: [],
                hrDependants: [],
                hrEmployeePool: [],
                hrSelectedEmployee: this.createEmptyHREmployee(),
                hrSearchText: "",
                empCode: "",
                empName: "",
                email: "",
                designation: "",
                department: "",
                selectedSection: "",
                isEmployee: true,
                isHR: true,
                canWrite: false
            });
            this.getView().setModel(oDependantModel, "dependant");

            var sEmail = this.getLaunchpadEmail();
            this.loadEmployeeDetails(sEmail);
            this.loadDependants(sEmail);

            if (oDependantModel.getProperty("/isHR")) {
                this.getEmployeeValueHelpDialog();
            }

            this.getView().setModel(new JSONModel({
                mode: "employee",
                employeeId: "",
                employeeName: "",
                usrId: DEFAULT_EMAIL,
                dependantName: "",
                relationship: "Husband",
                dob: ""
            }), "dialog");
        },

        applyRoleFlags: function (oUserModel) {
            var bIsHr = String(ROLE_FLAG || "").trim().toUpperCase() === "HR";
            oUserModel.setData({
                DependantsUser: true,
                DependantsHR: bIsHr
            });
        },

        getLaunchpadEmail: function () {
            return String(DEFAULT_EMAIL || "").trim();
        },

        createEmptyHREmployee: function () {
            return {
                Pernr: "",
                ename: "",
                designation: "",
                department: "",
                email: ""
            };
        },

        getEmployeeValueHelpDialog: function () {
            var oView = this.getView();
            if (!this.pEmpVHDialog) {
                this.pEmpVHDialog = Fragment.load({
                    id: oView.getId(),
                    name: "dependants.employeedependants.view.fragments.EmployeeValueHelp",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
            return this.pEmpVHDialog;
        },

        mapDependantRows: function (aResults) {
            return (aResults || []).map(function (oItem) {
                return {
                    Pernr: String(oItem.Pernr || oItem.PERNR || "").trim(),
                    ename: String(oItem.ename || oItem.ENAME || "").trim(),
                    usrId: String(oItem.usrId || oItem.USRID_LONG || "").trim(),
                    DEPNAME: String(oItem.DEPNAME || oItem.Depname || "").trim(),
                    RELATIONTYPE: String(oItem.RELATIONTYPE || oItem.Relationtype || "").trim(),
                    DOB: oItem.DOB || ""
                };
            });
        },

        matchesEmployee: function (oRow, sPernr, sEmail) {
            var sRowPernr = String((oRow && oRow.Pernr) || "").trim();
            var sTargetPernr = String(sPernr || "").trim();
            var sRowEmail = String((oRow && oRow.usrId) || "").trim();
            var sTargetEmail = String(sEmail || "").trim();

            if (sTargetPernr && sRowPernr && sTargetPernr === sRowPernr) {
                return true;
            }
            return Boolean(sTargetEmail && sRowEmail && sTargetEmail === sRowEmail);
        },

        resetHRSelection: function () {
            var oModel = this.getView().getModel("dependant");
            if (!oModel) {
                return;
            }
            oModel.setProperty("/hrSearchText", "");
            oModel.setProperty("/hrSelectedEmployee", this.createEmptyHREmployee());
            oModel.setProperty("/hrDependants", []);
            oModel.setProperty("/dependants", []);
        },

        onSectionNavigate: function () {},

        loadEmployeeDetails: function (sEmail) {
            var that = this;
            var oModel = this.getOwnerComponent().getModel();
            var oDepModel = this.getView().getModel("dependant");
            if (!oModel || !oDepModel) {
                return;
            }

            oModel.read("/ZHR_EMPDETAILSSet", {
                filters: [new Filter("USRID_LONG", FilterOperator.EQ, sEmail)],
                success: function (oData) {
                    var oEmp = oData && oData.results && oData.results[0];
                    if (!oEmp) {
                        return;
                    }
                    var sPernr = String(oEmp.PERNR || oEmp.Pernr || "").trim();
                    that.sLoggedInPernr = sPernr;
                    oDepModel.setProperty("/empCode", sPernr);
                    oDepModel.setProperty("/empName", String(oEmp.ENAME || oEmp.ename || "").trim());
                    oDepModel.setProperty("/email", String(oEmp.EMAIL || "").trim());
                    oDepModel.setProperty("/designation", String(oEmp.DESIGNATION || oEmp.Designation || "").trim());
                    oDepModel.setProperty("/department", String(oEmp.DPT_NAME || "").trim());
                },
                error: function () {
                    MessageBox.error("Failed to load employee details.");
                }
            });
        },

        loadDependants: function (sEmail) {
            var that = this;
            var oModel = this.getOwnerComponent().getModel();
            var oDepModel = this.getView().getModel("dependant");
            if (!oModel || !oDepModel) {
                return;
            }

            oModel.read("/ZHR_GetMedSet", {
                filters: [new Filter("USRID_LONG", FilterOperator.EQ, sEmail)],
                success: function (oData) {
                    var aResults = that.mapDependantRows((oData && oData.results) || []);
                    oDepModel.setProperty("/myDependants", aResults);
                    oDepModel.setProperty("/dependants", aResults);
                },
                error: function () {
                    MessageBox.error("Failed to load dependant records.");
                }
            });
        },

        loadHRDependantsByEmployee: function (oEmp) {
            var that = this;
            var oModel = this.getOwnerComponent().getModel();
            var oDepModel = this.getView().getModel("dependant");
            if (!oModel || !oDepModel || !oEmp) {
                return;
            }

            var sEmail = String(oEmp.email || "").trim();
            if (!sEmail) {
                oDepModel.setProperty("/hrDependants", []);
                oDepModel.setProperty("/dependants", []);
                MessageToast.show("Email is not available for the selected employee.");
                return;
            }

            oModel.read("/ZHR_GetMedSet", {
                filters: [new Filter("USRID_LONG", FilterOperator.EQ, sEmail)],
                success: function (oData) {
                    var aResults = that.mapDependantRows((oData && oData.results) || []);
                    oDepModel.setProperty("/hrDependants", aResults);
                    oDepModel.setProperty("/dependants", aResults);
                },
                error: function (oError) {
                    console.error("HR dependants read failed:", oError);
                    oDepModel.setProperty("/hrDependants", []);
                    oDepModel.setProperty("/dependants", []);
                    MessageBox.error("Failed to load HR dependant records.");
                }
            });
        },

        openAddDependantDialog: function (sMode) {
            var oView = this.getView();
            var oDepModel = oView.getModel("dependant");
            var bIsHR = sMode === "hr";

            var sEmployeeId = "";
            var sEmployeeName = "";
            var sUsrId = "";

            if (bIsHR) {
                var oHREmp = (oDepModel && oDepModel.getProperty("/hrSelectedEmployee")) || {};
                sEmployeeId = String(oHREmp.Pernr || "").trim();
                sEmployeeName = String(oHREmp.ename || "").trim();
                sUsrId = String(oHREmp.email || "").trim().toUpperCase();
                if (!sEmployeeId && !sEmployeeName) {
                    MessageToast.show("Please search and select an employee first.");
                    return;
                }
            } else {
                sEmployeeId = String(this.sLoggedInPernr || oDepModel.getProperty("/empCode") || "").trim();
                sEmployeeName = String(oDepModel.getProperty("/empName") || "").trim();
                sUsrId = DEFAULT_EMAIL;
            }

            oView.getModel("dialog").setData({
                mode: bIsHR ? "hr" : "employee",
                employeeId: sEmployeeId,
                employeeName: sEmployeeName,
                usrId: sUsrId,
                dependantName: "",
                relationship: "Husband",
                dob: ""
            });

            if (!this.pEmployeeAddDialog) {
                this.pEmployeeAddDialog = Fragment.load({
                    id: oView.getId(),
                    name: "dependants.employeedependants.view.fragments.AddDependant",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }

            this.pEmployeeAddDialog.then(function (oDialog) {
                oDialog.open();
            });
        },

        onAddDependant: function () {
            this.openAddDependantDialog("employee");
        },

        onAddDependantHR: function () {
            this.openAddDependantDialog("hr");
        },

        onSaveDependant: function () {
            var oView = this.getView();
            var oDepModel = oView.getModel("dependant");
            var oDialogModel = oView.getModel("dialog");
            if (!oDepModel || !oDialogModel) {
                return;
            }

            var oDraft = oDialogModel.getData() || {};
            var sName = String(oDraft.dependantName || "").trim().toUpperCase();
            var sRelation = String(oDraft.relationship || "").trim().toUpperCase();
            var sDob = oDraft.dob || "";
            if (!sName || !sRelation) {
                MessageToast.show("Please enter the required fields.");
                return;
            }

            var bIsHR = oDraft.mode === "hr";
            var oNewRow = {
                Pernr: String(oDraft.employeeId || (!bIsHR ? (this.sLoggedInPernr || oDepModel.getProperty("/empCode")) : "") || "").trim(),
                ename: String(oDraft.employeeName || "").trim(),
                usrId: String(oDraft.usrId || (!bIsHR ? DEFAULT_EMAIL : "")).trim(),
                DEPNAME: sName,
                RELATIONTYPE: sRelation,
                DOB: sDob
            };

            var sTargetPath = bIsHR ? "/hrDependants" : "/myDependants";
            var aTargetRows = (oDepModel.getProperty(sTargetPath) || []).slice();
            aTargetRows.push(oNewRow);
            oDepModel.setProperty(sTargetPath, aTargetRows);
            oDepModel.setProperty("/dependants", aTargetRows);

            var sLoggedInPernr = this.sLoggedInPernr || oDepModel.getProperty("/empCode");
            var sLoggedInEmail = this.getLaunchpadEmail();
            var oHREmp = oDepModel.getProperty("/hrSelectedEmployee") || {};

            if (bIsHR && this.matchesEmployee(oNewRow, sLoggedInPernr, sLoggedInEmail)) {
                var aMyRows = (oDepModel.getProperty("/myDependants") || []).slice();
                aMyRows.push(Object.assign({}, oNewRow));
                oDepModel.setProperty("/myDependants", aMyRows);
            } else if (!bIsHR && this.matchesEmployee(oNewRow, oHREmp.Pernr, oHREmp.email)) {
                var aHrRows = (oDepModel.getProperty("/hrDependants") || []).slice();
                aHrRows.push(Object.assign({}, oNewRow));
                oDepModel.setProperty("/hrDependants", aHrRows);
            }

            this.onCancelAddDialog();
            MessageToast.show("Dependant saved successfully.");
        },

        onDeleteDependant: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("dependant");
            if (!oContext) {
                return;
            }

            var aParts = oContext.getPath().split("/");
            var iIndex = parseInt(aParts.pop(), 10);
            var sArrayPath = aParts.join("/") || "/myDependants";

            var oDepModel = this.getView().getModel("dependant");
            var aDependants = (oDepModel.getProperty(sArrayPath) || []).slice();
            var oItem = aDependants[iIndex];
            if (!oItem) {
                return;
            }

            MessageBox.confirm(
                "Delete dependant \"" + (oItem.DEPNAME || "") + "\"?",
                {
                    title: "Confirm Delete",
                    actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                    emphasizedAction: MessageBox.Action.CANCEL,
                    onClose: function (sAction) {
                        if (sAction === MessageBox.Action.DELETE) {
                            aDependants.splice(iIndex, 1);
                            oDepModel.setProperty(sArrayPath, aDependants);
                            oDepModel.setProperty("/dependants", aDependants);

                            var sOtherPath = sArrayPath === "/hrDependants" ? "/myDependants" : "/hrDependants";
                            var aOtherRows = (oDepModel.getProperty(sOtherPath) || []).filter(function (oRow) {
                                return !(
                                    String(oRow.Pernr || "").trim() === String(oItem.Pernr || "").trim() &&
                                    String(oRow.usrId || "").trim() === String(oItem.usrId || "").trim() &&
                                    String(oRow.DEPNAME || "").trim() === String(oItem.DEPNAME || "").trim() &&
                                    String(oRow.RELATIONTYPE || "").trim() === String(oItem.RELATIONTYPE || "").trim() &&
                                    String(oRow.DOB || "").trim() === String(oItem.DOB || "").trim()
                                );
                            });
                            oDepModel.setProperty(sOtherPath, aOtherRows);

                            MessageToast.show("Dependant deleted.");
                        }
                    }
                }
            );
        },

        onCancelAddDialog: function () {
            if (this.pEmployeeAddDialog) {
                this.pEmployeeAddDialog.then(function (oDialog) {
                    if (oDialog && oDialog.isOpen()) {
                        oDialog.close();
                    }
                });
            }
        },

        onEmployeeValueHelp: function () {
            var that = this;
            var oView = this.getView();
            var oDepModel = oView.getModel("dependant");
            var oEmpService = this.getOwnerComponent().getModel("employeeService");
            if (!oEmpService) {
                MessageBox.error("employeeService model is not configured.");
                return;
            }

            var pDialog = this.getEmployeeValueHelpDialog();
            pDialog.then(function (oDialog) {
                var oBinding = oDialog.getBinding("items");
                if (oBinding) {
                    oBinding.filter([]);
                }
                oDialog.open("");
            });

            var aPool = (oDepModel && oDepModel.getProperty("/hrEmployeePool")) || [];
            if (aPool.length > 0) {
                return;
            }

            oEmpService.read("/ZC_EmployeeValueHelp", {
                urlParameters: { "$select": "Emp_Code,Emp_name,Emp_Desg,Emp_email,Department" },
                success: function (oData) {
                    var aList = ((oData && oData.results) || []).map(function (oEmp) {
                        return {
                            Pernr: oEmp.Emp_Code ? String(oEmp.Emp_Code).trim() : "",
                            ename: oEmp.Emp_name || "",
                            designation: oEmp.Emp_Desg || "",
                            email: oEmp.Emp_email ? String(oEmp.Emp_email).trim() : "",
                            department: oEmp.Department ? String(oEmp.Department).trim() : ""
                        };
                    });
                    oDepModel.setProperty("/hrEmployeePool", aList);
                },
                error: function (oError) {
                    console.error("Error loading employee details:", oError);
                    MessageBox.error("Failed to load employee details.");
                }
            });
        },

        onEmployeeSearchChange: function () {
            var oDepModel = this.getView().getModel("dependant");
            var sSearch = oDepModel && oDepModel.getProperty("/hrSearchText");
            if (!sSearch || !String(sSearch).trim()) {
                this.resetHRSelection();
            }
        },

        onClearEmployeeSearch: function (oEvent) {
            if (oEvent && oEvent.getId() === "liveChange" && String(oEvent.getParameter("value") || "").trim()) {
                return;
            }
            this.resetHRSelection();
        },

        onValueHelpSearch: function (oEvent) {
            var sVal = String(oEvent.getParameter("value") || "").trim();
            var oBinding = oEvent.getSource().getBinding("items");
            if (!oBinding) {
                return;
            }
            oBinding.filter([
                new Filter({
                    and: false,
                    filters: [
                        new Filter("Pernr", FilterOperator.Contains, sVal),
                        new Filter("ename", FilterOperator.Contains, sVal),
                        new Filter("designation", FilterOperator.Contains, sVal)
                    ]
                })
            ]);
        },

        onValueHelpConfirm: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");
            var oCtx = oSelectedItem && oSelectedItem.getBindingContext("dependant");
            if (!oCtx) {
                return;
            }

            var oEmp = oCtx.getObject();
            var oDepModel = this.getView().getModel("dependant");
            var oSelectedEmp = {
                Pernr: String(oEmp.Pernr || "").trim(),
                ename: oEmp.ename || "",
                designation: oEmp.designation || "",
                department: oEmp.department || "",
                email: String(oEmp.email || "").trim()
            };

            oDepModel.setProperty("/hrSelectedEmployee", oSelectedEmp);
            oDepModel.setProperty("/hrSearchText", oSelectedEmp.Pernr + " - " + oSelectedEmp.ename);
            this.loadHRDependantsByEmployee(oSelectedEmp);

            var oBinding = oEvent.getSource().getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        },

        onValueHelpCancel: function (oEvent) {
            var oBinding = oEvent.getSource().getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        }
    });
});