/*global QUnit*/

sap.ui.define([
	"dependants/employeedependants/controller/Dependants.controller"
], function (Controller) {
	"use strict";

	QUnit.module("Dependants Controller");

	QUnit.test("I should test the Dependants controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
