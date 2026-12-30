jQuery(document).ready(function($) {


    /*======= Skillset *=======*/
    
    $('.level-bar-inner').css('width', '0');
    
    $(window).on('load', function() {

        $('.level-bar-inner').each(function() {
        
            var itemWidth = $(this).data('level');
            
            $(this).animate({
                width: itemWidth
            }, 800);
            
        });

    });
    
    /* Bootstrap Tooltip for Skillset */
    $('.level-label').tooltip();
    
    /* GitHub activity: latest public events of my account */
    var $feed = $('#ghfeed');

    function describe(event) {
        var payload = event.payload;
        var repo = 'https://github.com/' + event.repo.name;

        switch (event.type) {
            case 'PushEvent':
                return { text: 'Pushed to ' + payload.ref.replace('refs/heads/', '') + ' in', url: repo };
            case 'PullRequestEvent':
                return { text: capitalize(payload.action) + ' pull request #' + payload.number + ' in', url: repo + '/pull/' + payload.number };
            case 'ReleaseEvent':
                return { text: 'Released ' + payload.release.tag_name + ' in', url: payload.release.html_url };
            case 'CreateEvent':
                return { text: 'Created ' + payload.ref_type + ' in', url: repo };
            case 'IssuesEvent':
                return { text: capitalize(payload.action) + ' issue #' + payload.issue.number + ' in', url: payload.issue.html_url };
            default:
                return null;
        }
    }

    function capitalize(word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
    }

    function showMessage(text) {
        $feed.empty().append($('<p>').text(text));
    }

    $.getJSON('https://api.github.com/users/PiotrSiatkowski/events/public')
        .done(function(events) {
            var $list = $('<ul class="list-unstyled">');

            $.each(events, function(i, event) {
                var item = describe(event);
                if (!item) { return; }

                $('<li>')
                    .append($('<a target="_blank">').attr('href', item.url).text(item.text + ' ' + event.repo.name))
                    .append($('<span class="date">').text(new Date(event.created_at).toLocaleDateString('en-GB')))
                    .appendTo($list);

                return $list.children().length < 8;
            });

            if ($list.children().length) {
                $feed.empty().append($list);
            } else {
                showMessage('No recent public activity.');
            }
        })
        .fail(function() {
            showMessage('GitHub activity is not available right now.');
        });


});
