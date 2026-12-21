// TERMINAL SWITCH RECEIVER
// Drop this script into a prim. It asks the website every few seconds
// whether the switch is OPEN or CLOSE and colors the prim to match.
//   open  -> green
//   close -> red

// 1. Replace with your own Netlify address (keep /api/state at the end)
string  STATE_URL = "https://YOUR-SITE-NAME.netlify.app/api/state";
float   POLL_SECONDS = 5.0;   // how often to check (don't go below ~2)

vector  GREEN = <0.0, 1.0, 0.0>;
vector  RED   = <1.0, 0.0, 0.0>;

string  current = "";   // last state we applied
key     request_id;

check()
{
    request_id = llHTTPRequest(STATE_URL,
        [HTTP_METHOD, "GET", HTTP_BODY_MAXLENGTH, 64], "");
}

apply(string state)
{
    if (state == current) return;      // nothing changed
    current = state;

    vector color = RED;
    if (state == "open") color = GREEN;

    // Color every face, make it glow a bit, and show a floating label
    llSetLinkPrimitiveParamsFast(LINK_THIS, [
        PRIM_COLOR, ALL_SIDES, color, 1.0,
        PRIM_GLOW, ALL_SIDES, 0.1,
        PRIM_FULLBRIGHT, ALL_SIDES, TRUE
    ]);
    llSetText(llToUpper(state), color, 1.0);
}

default
{
    state_entry()
    {
        current = "";
        check();
        llSetTimerEvent(POLL_SECONDS);
    }

    on_rez(integer p) { llResetScript(); }
    changed(integer c) { if (c & CHANGED_REGION_START) llResetScript(); }

    timer() { check(); }

    touch_start(integer n) { check(); }   // touch to force a refresh

    http_response(key id, integer status, list meta, string body)
    {
        if (id != request_id) return;
        if (status != 200)
        {
            llOwnerSay("Website answered " + (string)status + ", retrying...");
            return;
        }
        string state = llToLower(llStringTrim(body, STRING_TRIM));
        if (state == "open" || state == "close") apply(state);
    }
}
