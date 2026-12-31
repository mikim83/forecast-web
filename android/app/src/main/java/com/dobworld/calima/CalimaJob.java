package com.dobworld.calima;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;

/** Actualiza todos los widgets en cuanto hay red. */
public class CalimaJob extends JobService {
    static void schedule(Context context) {
        JobInfo.Builder job = new JobInfo.Builder(1, new ComponentName(context, CalimaJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
        if (Build.VERSION.SDK_INT >= 31) job.setExpedited(true);
        context.getSystemService(JobScheduler.class).schedule(job.build());
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            AppWidgetManager manager = AppWidgetManager.getInstance(this);
            for (int id : manager.getAppWidgetIds(new ComponentName(this, CalimaWidget.class))) CalimaWidget.update(this, manager, id);
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
