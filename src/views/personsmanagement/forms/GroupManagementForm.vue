<template>
  <div>
    <div>
      <CCol sm="12">
        <td class="h1">
          {{ $t('Group') }}
        </td>
      </CCol>
      <div style="height: 35px" />
    </div>
    <div>
      <CCol sm="12">
        <CCol sm="12">
          <CRow>
            <div>
              <CButton class="btn btn-primary mb-3 mr-3" size="lg" @click="clickOnAdd()">
                {{ $t('Add') }}
              </CButton>
            </div>

            <div>
              <CButton class="btn btn-danger mb-3" size="lg" @click="clickOnMultipleDelete()">
                {{ $t('Delete') }}
              </CButton>
            </div>
            <div style="margin-left: auto">
              <CInput v-model.lazy="value_searchingFilter" style="width: 400px" size="lg" :placeholder="$t('Search')">
                <template #prepend-content>
                  <CIcon name="cil-search" />
                </template>
              </CInput>
            </div>
          </CRow>
        </CCol>
      </CCol>
      <div style="height: 15px" />
    </div>
    <CCard>
      <CCardBody>
        <div>
          <div>
            <vxe-table :data="value_dataItemsToShow" stripe align="center" :cell-style="cellStyle"
              :header-cell-style="headerCellStyle" ref="mainTable" :checkbox-config="{ checkMethod: checkboxFixed }">
              <!-- @checkbox-all="selectAllEvent"
              @checkbox-change="selectChangeEvent" -->

              <vxe-table-column type="checkbox" width="10%" align="center" />
              <vxe-table-column :show-overflow="ellipsisMode" field="nameToShow" :title="$t('GroupName')" sortable width="16%"
                align="center" />
              <vxe-table-column :show-overflow="ellipsisMode" field="numberOfPersonInGroup"
                :title="$t('NumberOfPersonInGroup')" sortable width="12%" align="center" />
              <vxe-table-column :show-overflow="ellipsisMode" field="numberOfVisitorInGroup"
                :title="$t('NumberOfVisitorInGroup')" sortable width="12%" align="center" />
              <vxe-table-column :show-overflow="ellipsisMode" field="remarks" sortable width="14%" :title="$t('Remarks')"
                align="left" />
              <vxe-table-column :show-overflow="ellipsisMode" field="rules" :title="disp_rules" sortable width="auto"
                align="center" />
              <vxe-table-column :show-overflow="ellipsisMode" field="createDate" :title="$t('CreateDate')" sortable width="20%"
                align="center" />
              <vxe-table-column field="actionButton" title="" type="html" />
            </vxe-table>
          </div>
          <vxe-pager :layouts="[
              'PrevJump',
              'PrevPage',
              'Number',
              'NextPage',
              'NextJump',
              'FullJump',
              'Total',
            ]" :current-page="value_tablePage.currentPage" :page-size="value_tablePage.pageSize"
            :total="value_tablePage.totalResult" @page-change="handlePageChange" />
        </div>
      </CCardBody>
    </CCard>
  </div>
</template>

<script>
  import i18n from '@/i18n';
  import { mapState } from 'vuex';
  import TableObserver from '@/utils/TableObserver.vue';
  import { fetchAllEventRules, countRulesUsingGroup } from '@/utils/eventRules';

  export default {
    name: 'GroupManagementForm',
    props: {
      formData: Object,
      onAdd: { type: Function },
      onImport: { type: Function },
      onExport: { type: Function },
      onDelete: { type: Function },
      onModify: { type: Function },
      onCheck: { type: Function },
      onFetchDataCallback: { type: Function },
    },
    data() {
      return {

        value_dataItemsToShow: [],
        value_allTableItems: [],
        // 全部事件規則；null 代表還沒抓到或抓失敗（不知道群組有沒有被規則用到，所以不能刪）
        value_rule_list: null,
        value_tablePage: {
          currentPage: 1,
          pageSize: 10,
          totalResult: 0,
        },
        value_searchingFilter: '',

        disp_rules: i18n.formatter.format('Rules'),

        ...this.formData,
      };
    },
    mixins: [TableObserver],
    created() { },
    async mounted() {
      this.value_rule_list = await fetchAllEventRules(this);
      if (this.value_rule_list === null) {
        this.$fire({
          title: this.$t('NetworkLoss'),
          text: '',
          type: 'error',
          timer: 3000,
          confirmButtonColor: '#20a8d8',
        });
      }

      this.refreshTableItems();
      this.observeTableSize();
    },
    computed: {
      ...mapState(['ellipsisMode']),
    },
    updated() {
      this.value_dataItemsToShow.forEach((item) => {
        const checkButtonId = `actionOnCheck_${item.uuid}`;
        const modifyButtonId = `actionOnModify_${item.uuid}`;
        const deleteButtonId = `actionOnDelete_${item.uuid}`;

        let newCheckButton = null;
        const oldCheckButton = document.getElementById(checkButtonId);
        if (oldCheckButton && oldCheckButton.parentNode) {
          newCheckButton = oldCheckButton.cloneNode(true);
          oldCheckButton.parentNode.replaceChild(newCheckButton, oldCheckButton);
          if (newCheckButton) {
            newCheckButton.addEventListener('click', () => {
              this.clickOnCheck(item);
            });
          }
        }

        let newModifyButton = null;
        const oldModifyButton = document.getElementById(modifyButtonId);
        if (oldModifyButton && oldModifyButton.parentNode) {
          newModifyButton = oldModifyButton.cloneNode(true);
          oldModifyButton.parentNode.replaceChild(newModifyButton, oldModifyButton);

          if (newModifyButton) {
            newModifyButton.addEventListener('click', () => {
              this.clickOnModify(item);
            });
          }
        }

        let newDeleteButton = null;
        const oldDeleteButton = document.getElementById(deleteButtonId);
        if (oldDeleteButton && oldDeleteButton.parentNode) {
          newDeleteButton = oldDeleteButton.cloneNode(true);
          oldDeleteButton.parentNode.replaceChild(newDeleteButton, oldDeleteButton);

          if (newDeleteButton) {
            newDeleteButton.addEventListener('click', () => {
              this.clickOnSingleDelete(item);
            });
          }
        }
      });
    },
    watch: {
      value_searchingFilter() {
        this.value_tablePage.currentPage = 1;
        this.value_dataItemsToShow = this.generateFilteredData(
          this.value_allTableItems,
          this.value_searchingFilter,
        );
      },
    },
    methods: {
      checkboxFixed({ row }) {
        return !row.fixed;
      },
      headerCellStyle() {
        return 'fontSize: 18px';
      },
      cellStyle() {
        return 'fontSize:18px;';
      },
      // 有幾條規則用到這個群組（規則裡可能存 uuid 或群組名稱）；還不知道規則時回傳 null
      countRules(item) {
        return countRulesUsingGroup(this.value_rule_list, 'group_list', [item.uuid, item.name]);
      },
      // 有規則在用（或還不知道有沒有）的群組不能刪；不能刪時跳提示並回傳 false
      checkGroupsDeletable(list) {
        if (this.value_rule_list === null) {
          this.$fire({
            title: this.$t('NetworkLoss'),
            text: '',
            type: 'error',
            timer: 3000,
            confirmButtonColor: '#20a8d8',
          });
          return false;
        }
        const inUse = list.filter((item) => this.countRules(item) > 0);
        if (inUse.length > 0) {
          this.$fire({
            text: this.$t('GroupInUseByRulesCannotDelete', { groups: inUse.map((item) => item.name).join(', ') }),
            type: 'error',
            confirmButtonColor: '#20a8d8',
          });
          return false;
        }
        return true;
      },
      generateFilteredData(sourceData, filter) {
        const filteredItems = filter.length === 0
          ? sourceData
          : sourceData.filter((item) => (
            item.name.toLowerCase().indexOf(filter.toLowerCase()) > -1
            || item.remarks.toLowerCase().indexOf(filter.toLowerCase()) > -1
            || (item.createDate && item.createDate.toLowerCase().indexOf(filter.toLowerCase())) > -1
          ));

        this.value_tablePage.totalResult = filteredItems.length;
        const sliceList = filteredItems.slice(
          (this.value_tablePage.currentPage - 1) * this.value_tablePage.pageSize,
          this.value_tablePage.currentPage * this.value_tablePage.pageSize,
        );

        sliceList.forEach((item, idx) => {
          const localItem = item;

          const count = this.countRules(item);
          // 還不知道規則時顯示「-」，刪除按鈕也會停用
          sliceList[idx].rules = count === null ? '-' : count;

          localItem.nameToShow = item.name;
          if (item.no_edit !== true) {
            const modifyButtonId = `actionOnModify_${item.uuid}`;
            const deleteButtonId = `actionOnDelete_${item.uuid}`;

            localItem.actionButton = `<input type="button" id="${modifyButtonId}" value="${this.$t('Modify')}"`
              + ' class="btn btn-outline-primary btn-in-cell p-0"/>'
              + '<div style="height:15px;"></div>'
              + `<input type="button" id="${deleteButtonId}" value="${this.$t('Delete')}"`
              + ` class="${item.rules !== 0 ? 'disabled' : ''} btn btn-outline-danger btn-in-cell p-0"/>`;
          } else {
            const checkButtonId = `actionOnCheck_${item.uuid}`;
            localItem.actionButton = `<input type="button" id="${checkButtonId}" value="${this.$t('CheckInfo')}"`
              + ' class="btn btn-outline-warning btn-in-cell p-0"/>';
          }
        });
        return Object.assign([], sliceList);
      },
      refreshTableItems(cb) {
        if (this.onFetchDataCallback) {
          this.onFetchDataCallback((error, reset, more, tableItems) => {
            if (!error) {
              if (reset) {
                this.value_allTableItems = [];
                this.value_dataItemsToShow = [];
              }
              if (tableItems) {
                this.value_allTableItems = this.value_allTableItems.concat(tableItems);
                this.value_dataItemsToShow = this.generateFilteredData(
                  this.value_allTableItems,
                  this.value_searchingFilter,
                );
              }
              if (!more && cb) cb();
            } else if (cb) cb();
          });
        } else if (cb) cb();
      },
      handlePageChange({ currentPage, pageSize }) {
        this.value_tablePage.currentPage = currentPage;
        this.value_tablePage.pageSize = pageSize;
        this.value_dataItemsToShow = this.generateFilteredData(
          this.value_allTableItems,
          this.value_searchingFilter,
        );
        this.resizeOneTable();
      },
      clickOnAdd() {
        if (this.onAdd) this.onAdd();
      },
      deleteItem(listToDel) {
        if (this.onDelete && listToDel.length > 0) {
          this.onDelete(listToDel, (success) => {
            if (success) {
              listToDel.forEach((deletedItem) => {
                this.value_allTableItems = this.value_allTableItems.filter((item) => item.uuid !== deletedItem.uuid);
              });
              this.value_dataItemsToShow = this.generateFilteredData(
                this.value_allTableItems,
                this.value_searchingFilter,
              );
            }
          });
        } else {
          this.value_dataItemsToShow = this.generateFilteredData(
            this.value_allTableItems,
            this.value_searchingFilter,
          );
        }
      },
      clickOnSingleDelete(item) {
        if (!this.checkGroupsDeletable([item])) return;
        const list = [item];
        if (list.length > 0) {
          this.deleteItem(list);
        }
      },
      clickOnMultipleDelete() {
        const list = this.$refs.mainTable.getCheckboxRecords();
        const listToDel = list.filter((item) => !item.fixed);
        if (listToDel.length > 0 && !this.checkGroupsDeletable(listToDel)) return;
        this.deleteItem(listToDel);
      },
      clickOnModify(item) {
        if (this.onModify) this.onModify(item);
      },
      clickOnCheck(item) {
        if (this.onCheck) this.onCheck(item);
      },
    },
    components: {},
  };
</script>