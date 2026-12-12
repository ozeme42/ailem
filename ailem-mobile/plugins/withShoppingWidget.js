const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require('@expo/config-plugins');

const PACKAGE_NAME = 'com.ailem.mobile';

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:background="@drawable/widget_shopping_bg"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical"
        android:paddingBottom="8dp">

        <TextView
            android:id="@+id/widget_title"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:text="🛒 Alışveriş"
            android:textColor="#FFFFFF"
            android:textSize="15sp"
            android:textStyle="bold"
            android:maxLines="1"
            android:ellipsize="end" />

        <TextView
            android:id="@+id/widget_count"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#E0E7FF"
            android:textSize="11sp"
            android:textStyle="bold"
            android:background="@drawable/widget_pill_bg"
            android:paddingLeft="8dp"
            android:paddingRight="8dp"
            android:paddingTop="3dp"
            android:paddingBottom="3dp"
            android:layout_marginEnd="6dp" />

        <TextView
            android:id="@+id/widget_next_list_btn"
            android:layout_width="28dp"
            android:layout_height="28dp"
            android:gravity="center"
            android:text="⇄"
            android:textColor="#FFFFFF"
            android:textSize="14sp"
            android:textStyle="bold"
            android:background="@drawable/widget_pill_bg"
            android:layout_marginEnd="6dp" />

        <TextView
            android:id="@+id/widget_add_btn"
            android:layout_width="28dp"
            android:layout_height="28dp"
            android:gravity="center"
            android:text="+"
            android:textColor="#4F46E5"
            android:textSize="17sp"
            android:textStyle="bold"
            android:background="@drawable/widget_add_btn_bg" />
    </LinearLayout>

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:background="@drawable/widget_inner_bg"
        android:padding="6dp">

        <ListView
            android:id="@+id/widget_list_view"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:divider="#1A0F172A"
            android:dividerHeight="1dp"
            android:scrollbars="none" />

        <TextView
            android:id="@+id/widget_empty_view"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:gravity="center"
            android:text="Liste boş veya tümü alındı ✓"
            android:textColor="#64748B"
            android:textSize="13sp"
            android:textStyle="bold" />
    </FrameLayout>
</LinearLayout>
`;

const WIDGET_ITEM_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_item_row"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:paddingLeft="8dp"
    android:paddingRight="8dp"
    android:paddingTop="8dp"
    android:paddingBottom="8dp">

    <TextView
        android:id="@+id/widget_item_check"
        android:layout_width="20dp"
        android:layout_height="20dp"
        android:gravity="center"
        android:text=""
        android:background="@drawable/widget_check_circle"
        android:layout_marginEnd="9dp" />

    <TextView
        android:id="@+id/widget_item_name"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:text="Ürün"
        android:textColor="#0F172A"
        android:textSize="13sp"
        android:textStyle="bold"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/widget_item_qty"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text=""
        android:textColor="#6366F1"
        android:textSize="11sp"
        android:textStyle="bold"
        android:layout_marginStart="6dp" />
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="220dp"
    android:minHeight="160dp"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_shopping"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:startColor="#4F46E5" android:endColor="#7C3AED" android:angle="135" />
    <corners android:radius="22dp" />
</shape>
`;

const WIDGET_INNER_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="16dp" />
</shape>
`;

const WIDGET_PILL_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#33FFFFFF" />
    <corners android:radius="12dp" />
</shape>
`;

const WIDGET_ADD_BTN_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#FFFFFF" />
</shape>
`;

const WIDGET_CHECK_CIRCLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#F1F5F9" />
    <stroke android:width="1.5dp" android:color="#6366F1" />
</shape>
`;

const STORAGE_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object ShoppingWidgetStorage {
    private const val PREFS_NAME = "AilemShoppingWidgetPrefs"
    private const val KEY_DATA = "shopping_data_json"
    private const val KEY_PENDING_BOUGHT = "pending_bought_json"
    private const val KEY_LIST_INDEX = "selected_list_index"

    fun setShoppingData(context: Context, jsonStr: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_DATA, jsonStr)
            .apply()
        notifyAllWidgets(context)
    }

    fun getShoppingLists(context: Context): JSONArray {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_DATA, "[]") ?: "[]"
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    fun getCurrentListIndex(context: Context): Int {
        val lists = getShoppingLists(context)
        if (lists.length() == 0) return 0
        val idx = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getInt(KEY_LIST_INDEX, 0)
        return ((idx % lists.length()) + lists.length()) % lists.length()
    }

    fun cycleNextList(context: Context) {
        val lists = getShoppingLists(context)
        if (lists.length() <= 1) return
        val next = (getCurrentListIndex(context) + 1) % lists.length()
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_LIST_INDEX, next)
            .apply()
        notifyAllWidgets(context)
    }

    fun markItemBought(context: Context, listId: String, itemId: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

        // Append to pending bought queue so JS syncs with Firestore on open/resume
        val boughtArr = try {
            JSONArray(prefs.getString(KEY_PENDING_BOUGHT, "[]") ?: "[]")
        } catch (_: Exception) {
            JSONArray()
        }
        val entry = JSONObject().apply {
            put("listId", listId)
            put("id", itemId)
        }
        boughtArr.put(entry)

        // Immediately filter out item from local cached widget list for instant feedback
        val lists = getShoppingLists(context)
        val updatedLists = JSONArray()
        for (i in 0 until lists.length()) {
            val lObj = lists.optJSONObject(i) ?: continue
            if (lObj.optString("id") == listId) {
                val items = lObj.optJSONArray("items") ?: JSONArray()
                val remaining = JSONArray()
                for (j in 0 until items.length()) {
                    val itObj = items.optJSONObject(j) ?: continue
                    if (itObj.optString("id") != itemId) {
                        remaining.put(itObj)
                    }
                }
                val copy = JSONObject(lObj.toString())
                copy.put("items", remaining)
                updatedLists.put(copy)
            } else {
                updatedLists.put(lObj)
            }
        }

        prefs.edit()
            .putString(KEY_PENDING_BOUGHT, boughtArr.toString())
            .putString(KEY_DATA, updatedLists.toString())
            .apply()

        notifyAllWidgets(context)
    }

    fun getPendingBoughtJson(context: Context): String {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_PENDING_BOUGHT, "[]") ?: "[]"
    }

    fun clearPendingBought(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PENDING_BOUGHT, "[]")
            .apply()
    }

    fun notifyAllWidgets(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val cn = ComponentName(context, ShoppingWidgetProvider::class.java)
        val ids = manager.getAppWidgetIds(cn)
        if (ids.isNotEmpty()) {
            manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list_view)
            ShoppingWidgetProvider.updateAll(context, manager, ids)
        }
    }
}
`;

const SERVICE_KT = `package ${PACKAGE_NAME}

import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONObject

class ShoppingWidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory {
        return ShoppingRemoteViewsFactory(applicationContext)
    }
}

private class ShoppingRemoteViewsFactory(private val context: Context) : RemoteViewsService.RemoteViewsFactory {
    private val rows = mutableListOf<Triple<String, String, JSONObject>>() // listId, itemId, itemJson

    override fun onCreate() {}

    override fun onDataSetChanged() {
        rows.clear()
        val lists = ShoppingWidgetStorage.getShoppingLists(context)
        if (lists.length() == 0) return
        val idx = ShoppingWidgetStorage.getCurrentListIndex(context)
        val activeList = lists.optJSONObject(idx) ?: return
        val listId = activeList.optString("id", "")
        val items = activeList.optJSONArray("items") ?: return
        for (i in 0 until items.length()) {
            val item = items.optJSONObject(i) ?: continue
            if (!item.optBoolean("isBought", false)) {
                rows.add(Triple(listId, item.optString("id", ""), item))
            }
        }
    }

    override fun onDestroy() {
        rows.clear()
    }

    override fun getCount(): Int = rows.size

    override fun getViewAt(position: Int): RemoteViews {
        val rv = RemoteViews(context.packageName, R.layout.widget_shopping_item)
        if (position < 0 || position >= rows.size) return rv

        val (listId, itemId, item) = rows[position]
        val name = item.optString("name", "")
        val qty = item.optString("quantity", "")

        rv.setTextViewText(R.id.widget_item_name, name)
        if (qty.isNotEmpty()) {
            rv.setTextViewText(R.id.widget_item_qty, qty)
            rv.setViewVisibility(R.id.widget_item_qty, View.VISIBLE)
        } else {
            rv.setViewVisibility(R.id.widget_item_qty, View.GONE)
        }

        val fillIn = Intent().apply {
            putExtra("listId", listId)
            putExtra("itemId", itemId)
        }
        rv.setOnClickFillInIntent(R.id.widget_item_row, fillIn)
        return rv
    }

    override fun getLoadingView(): RemoteViews? = null
    override fun getViewTypeCount(): Int = 1
    override fun getItemId(position: Int): Long = position.toLong()
    override fun hasStableIds(): Boolean = true
}
`;

const PROVIDER_KT = `package ${PACKAGE_NAME}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews

class ShoppingWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        updateAll(context, appWidgetManager, appWidgetIds)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        when (intent.action) {
            ACTION_TOGGLE_ITEM -> {
                val listId = intent.getStringExtra("listId") ?: ""
                val itemId = intent.getStringExtra("itemId") ?: ""
                if (listId.isNotEmpty() && itemId.isNotEmpty()) {
                    ShoppingWidgetStorage.markItemBought(context, listId, itemId)
                }
            }
            ACTION_NEXT_LIST -> {
                ShoppingWidgetStorage.cycleNextList(context)
            }
        }
    }

    companion object {
        const val ACTION_TOGGLE_ITEM = "${PACKAGE_NAME}.WIDGET_TOGGLE_ITEM"
        const val ACTION_NEXT_LIST = "${PACKAGE_NAME}.WIDGET_NEXT_LIST"

        fun updateAll(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
            val lists = ShoppingWidgetStorage.getShoppingLists(context)
            val idx = ShoppingWidgetStorage.getCurrentListIndex(context)
            val activeList = if (lists.length() > 0) lists.optJSONObject(idx) else null
            val title = activeList?.optString("name")?.takeIf { it.isNotEmpty() } ?: "Alışveriş Listem"
            val itemsArr = activeList?.optJSONArray("items")
            var pendingCount = 0
            if (itemsArr != null) {
                for (i in 0 until itemsArr.length()) {
                    val obj = itemsArr.optJSONObject(i)
                    if (obj != null && !obj.optBoolean("isBought", false)) pendingCount++
                }
            }

            for (appWidgetId in appWidgetIds) {
                val rv = RemoteViews(context.packageName, R.layout.widget_shopping)
                rv.setTextViewText(R.id.widget_title, "🛒 $title")
                rv.setTextViewText(R.id.widget_count, "$pendingCount ürün")
                rv.setViewVisibility(R.id.widget_next_list_btn, if (lists.length() > 1) View.VISIBLE else View.GONE)

                val serviceIntent = Intent(context, ShoppingWidgetService::class.java).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
                    data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
                }
                rv.setRemoteAdapter(R.id.widget_list_view, serviceIntent)
                rv.setEmptyView(R.id.widget_list_view, R.id.widget_empty_view)

                // Item click broadcast template
                val toggleIntent = Intent(context, ShoppingWidgetProvider::class.java).apply {
                    action = ACTION_TOGGLE_ITEM
                }
                val togglePending = PendingIntent.getBroadcast(
                    context,
                    100,
                    toggleIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
                )
                rv.setPendingIntentTemplate(R.id.widget_list_view, togglePending)

                // Cycle next list click
                val nextIntent = Intent(context, ShoppingWidgetProvider::class.java).apply {
                    action = ACTION_NEXT_LIST
                }
                val nextPending = PendingIntent.getBroadcast(
                    context,
                    101,
                    nextIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                rv.setOnClickPendingIntent(R.id.widget_next_list_btn, nextPending)

                // Open shopping tab in app
                val openIntent = Intent(Intent.ACTION_VIEW, Uri.parse("ailemmobile://shopping")).apply {
                    setPackage(context.packageName)
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                val openPending = PendingIntent.getActivity(
                    context,
                    102,
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                rv.setOnClickPendingIntent(R.id.widget_add_btn, openPending)
                rv.setOnClickPendingIntent(R.id.widget_title, openPending)

                manager.updateAppWidget(appWidgetId, rv)
            }
        }
    }
}
`;

const WIDGET_MODULE_KT = `package ${PACKAGE_NAME}

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.graphics.Color
import android.os.Build
import androidx.core.view.WindowCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WidgetModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = "WidgetModule"

    @ReactMethod
    fun setShoppingData(jsonStr: String) {
        ShoppingWidgetStorage.setShoppingData(reactContext, jsonStr)
    }

    @ReactMethod
    fun requestPinWidget(promise: Promise) {
        try {
            val manager = AppWidgetManager.getInstance(reactContext)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported) {
                val cn = ComponentName(reactContext, ShoppingWidgetProvider::class.java)
                val ok = manager.requestPinAppWidget(cn, null, null)
                promise.resolve(ok)
            } else {
                promise.resolve(false)
            }
        } catch (e: Exception) {
            promise.reject("WIDGET_PIN_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun setSystemBarsTheme(isDark: Boolean) {
        val activity = reactContext.currentActivity ?: return
        activity.runOnUiThread {
            val win = activity.window ?: return@runOnUiThread
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                win.isNavigationBarContrastEnforced = false
            }
            win.navigationBarColor = if (isDark) Color.parseColor("#0f172a") else Color.WHITE
            WindowCompat.getInsetsController(win, win.decorView).isAppearanceLightNavigationBars = !isDark
        }
    }
}

class WidgetHelperModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = "WidgetHelper"

    @ReactMethod
    fun getPendingBoughtItems(promise: Promise) {
        promise.resolve(ShoppingWidgetStorage.getPendingBoughtJson(reactContext))
    }

    @ReactMethod
    fun clearPendingBoughtItems() {
        ShoppingWidgetStorage.clearPendingBought(reactContext)
    }
}
`;

const WIDGET_PACKAGE_KT = `package ${PACKAGE_NAME}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class WidgetPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(WidgetModule(reactContext), WidgetHelperModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;

function writeWidgetNativeFiles(androidRoot) {
  const pkgPath = path.join(androidRoot, 'app', 'src', 'main', 'java', ...PACKAGE_NAME.split('.'));
  const resPath = path.join(androidRoot, 'app', 'src', 'main', 'res');
  const layoutPath = path.join(resPath, 'layout');
  const xmlPath = path.join(resPath, 'xml');
  const drawablePath = path.join(resPath, 'drawable');

  [pkgPath, layoutPath, xmlPath, drawablePath].forEach((dir) => {
    fs.mkdirSync(dir, { recursive: true });
  });

  fs.writeFileSync(path.join(layoutPath, 'widget_shopping.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(layoutPath, 'widget_shopping_item.xml'), WIDGET_ITEM_XML, 'utf8');
  fs.writeFileSync(path.join(xmlPath, 'shopping_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  fs.writeFileSync(path.join(drawablePath, 'widget_shopping_bg.xml'), WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(drawablePath, 'widget_inner_bg.xml'), WIDGET_INNER_BG_XML, 'utf8');
  fs.writeFileSync(path.join(drawablePath, 'widget_pill_bg.xml'), WIDGET_PILL_BG_XML, 'utf8');
  fs.writeFileSync(path.join(drawablePath, 'widget_add_btn_bg.xml'), WIDGET_ADD_BTN_BG_XML, 'utf8');
  fs.writeFileSync(path.join(drawablePath, 'widget_check_circle.xml'), WIDGET_CHECK_CIRCLE_XML, 'utf8');

  fs.writeFileSync(path.join(pkgPath, 'ShoppingWidgetStorage.kt'), STORAGE_KT, 'utf8');
  fs.writeFileSync(path.join(pkgPath, 'ShoppingWidgetService.kt'), SERVICE_KT, 'utf8');
  fs.writeFileSync(path.join(pkgPath, 'ShoppingWidgetProvider.kt'), PROVIDER_KT, 'utf8');
  fs.writeFileSync(path.join(pkgPath, 'WidgetModule.kt'), WIDGET_MODULE_KT, 'utf8');
  fs.writeFileSync(path.join(pkgPath, 'WidgetPackage.kt'), WIDGET_PACKAGE_KT, 'utf8');
}

function withShoppingWidget(config) {
  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (!app) return mod;

    app.receiver = app.receiver || [];
    const hasReceiver = app.receiver.some(
      (r) => r.$?.['android:name'] === '.ShoppingWidgetProvider'
    );
    if (!hasReceiver) {
      app.receiver.push({
        $: {
          'android:name': '.ShoppingWidgetProvider',
          'android:exported': 'true',
          'android:label': 'Ailem Alışveriş Listesi',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': `${PACKAGE_NAME}.WIDGET_TOGGLE_ITEM` } },
              { $: { 'android:name': `${PACKAGE_NAME}.WIDGET_NEXT_LIST` } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/shopping_widget_info',
            },
          },
        ],
      });
    }

    app.service = app.service || [];
    const hasService = app.service.some(
      (s) => s.$?.['android:name'] === '.ShoppingWidgetService'
    );
    if (!hasService) {
      app.service.push({
        $: {
          'android:name': '.ShoppingWidgetService',
          'android:permission': 'android.permission.BIND_REMOTEVIEWS',
          'android:exported': 'false',
        },
      });
    }

    return mod;
  });

  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;
    if (!contents.includes('WidgetPackage()')) {
      contents = contents.replace(
        '// add(MyReactNativePackage())',
        '// add(MyReactNativePackage())\n          add(WidgetPackage())'
      );
      mod.modResults.contents = contents;
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      writeWidgetNativeFiles(mod.modResults.platformProjectRoot);
      return mod;
    },
  ]);

  return config;
}

module.exports = withShoppingWidget;
module.exports.writeWidgetNativeFiles = writeWidgetNativeFiles;
